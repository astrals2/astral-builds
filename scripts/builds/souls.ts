import type { BuildConfig } from '../../src/core/types'
import { contextFrom, evaluateContext, indexItems } from '../../src/core/engine'
import { optimize } from '../../src/core/optimizer'
import type { Work } from './derive'

export interface Points {
  /** Sum of all attributes at the level the build is for. */
  total: number
  /** Attributes that decide the goal. */
  damage: string[]
  /** Values kept for staying alive. The class may force more. */
  keep: Record<string, number>
  /** Gets points the goal has no use for. */
  spare: string
  /** Slots searched together with the points. */
  gear: string[]
  limits?: { metric: string; max?: number }[]
  /** Settings to compare, such as infusions. The best few go through the full search. */
  sweep?: (w: Work, start: BuildConfig) => Record<string, string>[]
}
/**
 * The goal is a sum of one curve for each attribute, so the best split of points can be found exactly:
 * measure each curve alone, then add attributes one at a time and keep the best total for every number of points. Gear is chosen in turn with it.
 */
export function points(o: Points) {
  return (w: Work, start: BuildConfig) => {
    const index = indexItems(w.all), score = (c: BuildConfig) => evaluateContext(w.adapter, contextFrom(c, index, w.aux)).result.metrics[w.spec.objective] ?? 0
    const classes = w.items.filter((i) => i.kind === 'class'), every = Object.keys(classes[0]!.data!.base as object)
    let evaluations = 0
    const place = (config: BuildConfig): BuildConfig | null => {
      const bare = { ...config, slots: { ...config.slots, class: null } }, high = { ...bare, inputs: { ...bare.inputs, ...Object.fromEntries(every.map((a) => [a, 99])) } }
      const need = Object.fromEntries(w.adapter.allocation!(contextFrom(high, index, w.aux))!.inputs.map((i) => [i.id, i.min]))
      const flat = { ...bare, inputs: { ...bare.inputs, ...Object.fromEntries(o.damage.map((a) => [a, 1])) } }, zero = score(flat)
      const gain = Object.fromEntries(o.damage.map((a) => {
        const at = (x: number) => score({ ...flat, inputs: { ...flat.inputs, [a]: x } }) - zero
        evaluations += 3
        return [a, at(99) === 0 && at(40) === 0 ? null : Array.from({ length: 100 }, (_, x) => (x ? at(x) : 0))]
      }))
      let best: { gain: number; id: string; values: Record<string, number> } | undefined
      for (const c of classes) {
        const base = c.data!.base as Record<string, number>, floor = (a: string) => Math.max(base[a]!, need[a] ?? 0, o.damage.includes(a) ? 0 : (o.keep[a] ?? 0)), free = o.total - every.reduce((n, a) => n + floor(a), 0)
        if (free < 0) continue
        let table: { gain: number; values: Record<string, number> }[] = [{ gain: 0, values: {} }]
        for (const a of o.damage) {
          const f = gain[a]
          if (!f) { table = table.map((x) => ({ gain: x.gain, values: { ...x.values, [a]: floor(a) } })); continue }
          const next: typeof table = []
          for (let spent = 0; spent <= free; spent++) for (let add = 0; add <= Math.min(spent, 99 - floor(a)); add++) {
            const x = table[spent - add]
            if (x && x.gain + f[floor(a) + add]! > (next[spent]?.gain ?? -Infinity) + 1e-9) next[spent] = { gain: x.gain + f[floor(a) + add]!, values: { ...x.values, [a]: floor(a) + add } }
          }
          table = next
        }
        table.forEach((x, spent) => {
          if (x.gain <= (best?.gain ?? -Infinity) + 1e-9) return
          const values = { ...Object.fromEntries(every.map((a) => [a, floor(a)])), ...x.values }
          let left = free - spent
          for (const a of [o.spare, ...Object.keys(o.keep), ...every]) { const add = Math.min(left, 99 - values[a]!); values[a]! += add; left -= add }
          best = { gain: x.gain, id: c.id, values }
        })
      }
      return best ? { slots: { ...config.slots, class: best.id }, inputs: { ...config.inputs, ...best.values } } : null
    }
    const gear = (c: BuildConfig) => { const r = optimize(w.adapter, c, w.items, w.aux, { objective: w.spec.objective, slots: o.gear, limits: o.limits, maxEvaluations: 20_000 }); evaluations += r.evaluations; return r.feasible ? r.config : c }
    const first = (o.sweep?.(w, start) ?? [{}]).flatMap((s) => { const c = place({ ...start, inputs: { ...start.inputs, ...s } }); return c ? [{ config: c, score: score(c) }] : [] }).sort((a, b) => b.score - a.score)
    let best = first[0]
    for (const option of first.slice(0, 3)) {
      let current = option
      for (let round = 0; round < 4; round++) {
        const geared = gear(current.config), next = place(geared) ?? geared, s = score(next)
        if (s <= current.score + 1e-9) break
        current = { config: next, score: s }
      }
      if (current.score > best!.score + 1e-9) best = current
    }
    return { config: best?.config ?? start, evaluations, exhaustive: false }
  }
}

import type { BuildConfig, GameItem } from '../../src/core/types'
import { contextFrom, evaluateContext, indexItems } from '../../src/core/engine'
import { optimize, type OptimizeOptions } from '../../src/core/optimizer'
import type { SetDef } from '../../src/games/shared/stat-game'
import type { Work } from './derive'

/**
 * For games with thousands of items and with sets. First keep the items that add most in each slot, for the goal and for each limit.
 * Then climb from an empty build and from each of the best full sets, and prune again around the result.
 */
export function climb(o: { top?: number; sets?: number; limits?: OptimizeOptions['limits']; /** Metrics that also decide which items stay in the pool. */ also?: string[]; evaluations?: number }) {
  return (w: Work, start: BuildConfig) => {
    const index = indexItems(w.all), slots = w.adapter.slots.filter((s) => w.spec.slots!.includes(s.id)), limits = [...(o.limits ?? []), ...(w.spec.limits ?? [])], watch = [...limits.filter((l) => l.min != null).map((l) => l.metric), ...(o.also ?? [])]
    const measure = (c: BuildConfig) => evaluateContext(w.adapter, contextFrom(c, index, w.aux)), short = (m: Record<string, number | null>) => limits.reduce((n, l) => n + Math.max(0, (l.min ?? -Infinity) - (m[l.metric] ?? 0)) + Math.max(0, (m[l.metric] ?? 0) - (l.max ?? Infinity)), 0)
    let evaluations = 0
    const pool = (around: BuildConfig) => {
      const keep = new Set<string>(Object.values(around.slots).filter((x): x is string => !!x))
      for (const slot of slots) {
        const fit = w.items.filter((i) => slot.kinds.includes(i.kind)), ctx = contextFrom({ ...around, slots: { ...around.slots, [slot.id]: null } }, index, w.aux)
        const scored = fit.filter((i) => w.adapter.accepts?.(ctx, slot, i) ?? true).map((i) => ({ i, m: measure({ ...around, slots: { ...around.slots, [slot.id]: i.id } }).result.metrics }))
        evaluations += scored.length
        const best = (metric: string, n: number) => { for (const x of [...scored].sort((a, b) => (b.m[metric] ?? 0) - (a.m[metric] ?? 0) || a.i.id.localeCompare(b.i.id)).slice(0, n)) keep.add(x.i.id) }
        best(w.spec.objective, o.top ?? 25)
        for (const m of watch) best(m, 6)
      }
      return w.items.filter((i) => keep.has(i.id))
    }
    const members = new Map<string, GameItem[]>()
    for (const i of w.items) if (typeof i.data?.set === 'string' && slots.some((s) => s.kinds.includes(i.kind))) members.set(i.data.set, [...(members.get(i.data.set) ?? []), i])
    const dressed = [...members].filter(([id]) => (w.aux.sets as Record<string, SetDef> | undefined)?.[id]).map(([, list]) => {
      let c = start
      for (const i of list) { const slot = slots.find((s) => s.kinds.includes(i.kind) && !c.slots[s.id] && (w.adapter.accepts?.(contextFrom(c, index, w.aux), s, i) ?? true)); if (slot) c = { ...c, slots: { ...c.slots, [slot.id]: i.id } } }
      evaluations++
      return { c, list, m: measure(c).result.metrics }
    }).sort((a, b) => (b.m[w.spec.objective] ?? 0) - (a.m[w.spec.objective] ?? 0)).slice(0, o.sets ?? 6)
    const run = (from: BuildConfig, items: GameItem[]) => {
      const r = optimize(w.adapter, from, items, w.aux, { objective: w.spec.objective, slots: slots.map((s) => s.id), limits, maxEvaluations: o.evaluations ?? 15_000 }), e = measure(r.config)
      evaluations += r.evaluations
      return { config: r.config, bad: e.issues.filter((i) => i.level === 'error').length * 1000 + short(e.result.metrics), score: e.result.metrics[w.spec.objective] ?? -Infinity }
    }
    type Run = ReturnType<typeof run>
    const better = (a: Run, b: Run) => a.bad < b.bad - 1e-9 || (Math.abs(a.bad - b.bad) <= 1e-9 && a.score > b.score + 1e-9)
    const first = pool(start), withSets = [...new Map([...first, ...dressed.flatMap((d) => d.list)].map((i) => [i.id, i])).values()]
    // A climb cannot see how far it is from a minimum, so one start already meets them all.
    let ready = start
    const met: NonNullable<OptimizeOptions['limits']> = []
    for (const l of limits.filter((x) => x.min != null)) {
      const r = optimize(w.adapter, ready, withSets, w.aux, { objective: l.metric, slots: slots.map((s) => s.id), limits: met, maxEvaluations: 6_000 })
      evaluations += r.evaluations
      if (r.feasible) ready = r.config
      met.push(l)
    }
    let best = [start, ...(ready === start ? [] : [ready]), ...dressed.map((d) => d.c)].map((c) => run(c, withSets)).reduce((a, b) => (better(b, a) ? b : a))
    for (let round = 0; round < 3; round++) {
      const next = run(best.config, [...new Map([...pool(best.config), ...dressed.flatMap((d) => d.list)].map((i) => [i.id, i])).values()])
      if (!better(next, best)) break
      best = next
    }
    if (best.bad) throw new Error(`${w.spec.slug}: no build meets the limits`)
    return { config: best.config, evaluations, exhaustive: false }
  }
}

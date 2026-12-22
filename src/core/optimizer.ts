import { contextFrom, evaluateContext, indexItems } from './engine'
import type { BuildConfig, GameAdapter, GameItem, SlotDef } from './types'

export interface OptimizeOptions {
  objective: string
  /** Slots the search may change. Everything else stays as it is. */
  slots: string[]
  /** Restrict candidates to these item ids (what the player owns). */
  pool?: string[]
  limits?: { metric: string; max?: number; min?: number }[]
  /** Also redistribute attribute points, where the game has a budget. */
  allocate?: boolean
  maxEvaluations?: number
}
export interface OptimizeResult {
  config: BuildConfig
  score: number | null
  initialScore: number | null
  /** True only when every combination was checked, so the result is proven best. */
  exhaustive: boolean
  /** False when nothing found meets the limits and the game's rules. The result is then only the closest. */
  feasible: boolean
  evaluations: number
}

interface Rank { errors: number; score: number }
const better = (a: Rank, b: Rank) => (a.errors !== b.errors ? a.errors < b.errors : a.score > b.score + 1e-9)

/** How finely the room under a cap is divided. */
const STEPS = 1000
/** One choice in the knapsack, linked to the choice for the slot before. */
interface Step { gain: number; id: string | null; from?: Step }

/** Deterministic search: exhaustive when small enough, otherwise coordinate ascent with pair swaps. */
export function optimize(adapter: GameAdapter, start: BuildConfig, items: GameItem[], aux: Record<string, unknown>, options: OptimizeOptions): OptimizeResult {
  const metric = adapter.metrics.find((m) => m.id === options.objective && m.objective)
  if (!metric) throw new Error(`"${options.objective}" is not an optimisation goal for this game`)
  const sign = metric.higherIsBetter ? 1 : -1
  const index = indexItems(items), pool = options.pool && new Set(options.pool), cap = options.maxEvaluations ?? 60_000
  let evaluations = 0

  const rank = (config: BuildConfig): Rank => {
    evaluations++
    const { issues, result } = evaluateContext(adapter, contextFrom(config, index, aux))
    let errors = issues.filter((i) => i.level === 'error').length
    for (const l of options.limits ?? []) {
      const v = result.metrics[l.metric]
      if (v == null || (l.max != null && v > l.max + 1e-9) || (l.min != null && v < l.min - 1e-9)) errors++
    }
    const v = result.metrics[metric.id]
    return { errors, score: v == null ? -Infinity : sign * v }
  }
  const set = (c: BuildConfig, id: string, value: string | null): BuildConfig => ({ ...c, slots: { ...c.slots, [id]: value } })
  const candidates = (slot: SlotDef, config: BuildConfig): (string | null)[] => {
    const ctx = contextFrom(config, index, aux)
    const list = items.filter((i) => slot.kinds.includes(i.kind) && (!pool || pool.has(i.id)) && (adapter.accepts?.(ctx, slot, i) ?? true)).map((i) => i.id)
    return slot.required ? list : [null, ...list]
  }

  let config = structuredClone(start)
  const initial = rank(config), slots = adapter.slots.filter((s) => options.slots.includes(s.id))
  // Start only from what the player owns. A required slot keeps its item when nothing owned fits it.
  if (pool) for (const s of slots) { const id = config.slots[s.id]; if (id && !pool.has(id) && !(s.required && !candidates(s, config).length)) config = set(config, s.id, null) }
  let best = rank(config)
  const lists = slots.map((s) => candidates(s, config))
  const space = lists.reduce((n, l) => n * Math.max(1, l.length), 1)
  // `accepts` may depend on other free slots, so only independent searches can claim proof.
  const exhaustive = slots.length > 0 && !options.allocate && space <= 20_000 && slots.length <= 3 && (slots.length === 1 || !adapter.accepts)

  if (exhaustive) {
    const walk = (depth: number, current: BuildConfig) => {
      if (depth === slots.length) { const r = rank(current); if (better(r, best)) { best = r; config = current } return }
      for (const id of lists[depth]!) walk(depth + 1, set(current, slots[depth]!.id, id))
    }
    walk(0, config)
  } else if (slots.length) {
    const top = new Map<string, (string | null)[]>()
    const pass = () => {
      let improved = false
      for (const slot of slots) {
        const scored: { id: string | null; r: Rank }[] = []
        for (const id of candidates(slot, config)) {
          if (evaluations >= cap) return false
          scored.push({ id, r: rank(set(config, slot.id, id)) })
        }
        scored.sort((a, b) => a.r.errors - b.r.errors || b.r.score - a.r.score || String(a.id).localeCompare(String(b.id)))
        top.set(slot.id, scored.slice(0, 8).map((s) => s.id))
        const first = scored[0]
        if (first && better(first.r, best)) { best = first.r; config = set(config, slot.id, first.id); improved = true }
      }
      return improved
    }
    const climb = () => { for (let round = 0; round < 8; round++) {
      while (pass()) { /* climb until no single change helps */ }
      if (evaluations >= cap) break
      // Escape combinations that only pay off together, such as set bonuses.
      let improved = false
      for (let a = 0; a < slots.length; a++) for (let b = a + 1; b < slots.length; b++)
        for (const x of top.get(slots[a]!.id) ?? []) for (const y of top.get(slots[b]!.id) ?? []) {
          if (evaluations >= cap) break
          const next = set(set(config, slots[a]!.id, x), slots[b]!.id, y), r = rank(next)
          if (better(r, best)) { best = r; config = next; improved = true }
        }
      if (!improved) break
    } }
    climb()
    // Under a cap, such as weight, the first good item can use up the room of the others. Treat the change each item makes as if it simply added up,
    // solve that as a knapsack, and climb again from the answer.
    const cap1 = options.limits?.find((l) => l.max != null && l.max > 0)
    for (let round = 0; cap1 && slots.length > 1 && round < 4 && evaluations < cap; round++) {
      const measure = (c: BuildConfig) => { evaluations++; const m = evaluateContext(adapter, contextFrom(c, index, aux)).result.metrics; return { gain: sign * (m[metric.id] ?? -Infinity), use: (m[cap1.metric] ?? 0) / cap1.max! } }
      const home = config, before = best, now = measure(home), found: { config: BuildConfig; best: Rank }[] = []
      const changes = slots.map((slot) => candidates(slot, home).map((id) => { const m = measure(set(home, slot.id, id)); return { id, gain: m.gain - now.gain, use: m.use - now.use } }).filter((x) => Number.isFinite(x.gain)))
      if (changes.some((l) => !l.length)) break
      const least = changes.map((l) => Math.min(...l.map((x) => x.use))), room = 1 - now.use - least.reduce((n, x) => n + x, 0)
      if (!(room > 0)) break
      let table: (Step | undefined)[] = [{ gain: 0, id: null }]
      changes.forEach((list, i) => {
        const next: typeof table = [], cost = list.map((x) => Math.ceil(((x.use - least[i]!) / room) * STEPS - 1e-6))
        table.forEach((t, used) => { if (t) list.forEach((x, n) => { const to = used + cost[n]!; if (to <= STEPS && t.gain + x.gain > (next[to]?.gain ?? -Infinity)) next[to] = { gain: t.gain + x.gain, id: x.id, from: t } }) })
        table = next
      })
      for (const share of [1, 0.97, 0.9]) {
        const pick = table.slice(0, STEPS * share + 1).reduce((x, y) => (y && y.gain > (x?.gain ?? -Infinity) ? y : x), undefined)
        if (!pick) continue
        config = home
        for (let i = slots.length - 1, at: Step = pick; i >= 0; i--, at = at.from!) config = set(config, slots[i]!.id, at.id)
        best = rank(config); climb()
        found.push({ config, best })
      }
      const top1 = found.reduce((x, y) => (better(y.best, x.best) ? y : x), { config: home, best: before })
      config = top1.config; best = top1.best
      if (!better(best, before)) break
    }
  }

  if (options.allocate) {
    const plan = adapter.allocation?.(contextFrom(config, index, aux))
    if (plan) {
      const with_ = (c: BuildConfig, values: Record<string, number>): BuildConfig => ({ ...c, inputs: { ...c.inputs, ...values } })
      const climb = (values: Record<string, number>) => {
        let current = with_(config, values), r = rank(current)
        for (const step of [16, 8, 4, 2, 1]) for (let moved = true; moved && evaluations < cap;) {
          moved = false
          for (const from of plan.inputs) for (const to of plan.inputs) {
            const a = Number(current.inputs[from.id]), b = Number(current.inputs[to.id])
            if (from === to || a - step < from.min || b + step > to.max) continue
            const next = with_(current, { [from.id]: a - step, [to.id]: b + step }), nr = rank(next)
            if (better(nr, r)) { current = next; r = nr; moved = true }
          }
        }
        if (better(r, best)) { best = r; config = current }
      }
      const now = Object.fromEntries(plan.inputs.map((i) => [i.id, Number(config.inputs[i.id])]))
      climb(now)
      // Restart from each "all points here" corner so one soft cap cannot trap the search.
      for (const main of plan.inputs) {
        const v = Object.fromEntries(plan.inputs.map((i) => [i.id, i.min]))
        let left = plan.total - plan.inputs.reduce((n, i) => n + i.min, 0)
        for (const i of [main, ...plan.inputs.filter((x) => x !== main)]) { const add = Math.min(left, i.max - i.min); v[i.id] = i.min + add; left -= add }
        if (left === 0) climb(v)
      }
    }
  }
  const out = (r: Rank) => (Number.isFinite(r.score) ? sign * r.score : null)
  return { config, score: out(best), initialScore: out(initial), exhaustive, feasible: best.errors === 0, evaluations }
}

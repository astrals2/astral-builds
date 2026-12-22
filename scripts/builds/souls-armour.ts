import type { BuildConfig } from '../../src/core/types'
import { contextFrom, evaluateContext, indexItems } from '../../src/core/engine'
import type { Work } from './derive'
import type { GameBuilds, Quick } from './games'

/** Every total here is a sum over the pieces, so the best set within a weight can be found exactly. `second` settles ties. */
const knapsack = (second: string) => (w: Work, start: BuildConfig) => {
  const index = indexItems(w.all), limit = w.spec.limits?.find((l) => l.metric === 'weight')?.max ?? 1000, size = Math.round(limit * 10)
  const slots = w.adapter.slots.map((s) => w.items.filter((i) => s.kinds.includes(i.kind)).map((i) => { const m = evaluateContext(w.adapter, contextFrom({ ...start, slots: { [s.id]: i.id } }, index, w.aux)).result.metrics; return { slot: s.id, id: i.id, weight: Math.round((i.stats.weight ?? 0) * 10), score: (m[w.spec.objective] ?? 0) + (m[second] ?? 0) / 1e6 } }))
  let best: { score: number; slots: Record<string, string> }[] = Array.from({ length: size + 1 }, () => ({ score: 0, slots: {} })), evaluations = 0
  for (const options of slots) {
    const before = best
    evaluations += options.length
    best = before.map((none, room) => options.reduce((top, o) => { const rest = before[room - o.weight]; return rest && rest.score + o.score > top.score ? { score: rest.score + o.score, slots: { ...rest.slots, [o.slot]: o.id } } : top }, none))
  }
  return { config: { ...start, slots: { ...start.slots, ...best[size]!.slots } }, evaluations, exhaustive: true }
}

/** The best armour for each goal within each weight budget. */
export const armourBuilds = (goals: [objective: string, name: string, when: string][], budgets: number[], fill: string): GameBuilds => ({
  specs: () => budgets.flatMap((max, i) => goals.map(([objective, name, when]): Quick => ({
    title: Number.isFinite(max) ? `${name}, up to ${max} weight` : `${name}, any weight`, category: i < budgets.length / 3 ? 'light' : i < (budgets.length * 2) / 3 ? 'medium' : 'heavy', objective, equip: {}, ...(Number.isFinite(max) && { limits: [{ metric: 'weight', max }] }),
    summary: `Armour with the most ${name.toLowerCase()}${Number.isFinite(max) ? ` that weighs ${max} or less` : ' at any weight'}.`, when, avoid: 'Choosing the budget without counting your weapons and shield.', adapt: 'Take the build with the largest budget that still lets you roll as you like.',
  }))),
  fill: [[fill, 'Raises physical defence']],
  plan: { search: knapsack(fill) },
})

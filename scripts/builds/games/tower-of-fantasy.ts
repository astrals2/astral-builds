import type { GameBuilds, Quick } from '.'
import type { BuildConfig, GameItem } from '../../../src/core/types'
import { contextFrom, evaluateContext, indexItems } from '../../../src/core/engine'
import type { Work } from '../derive'

const LEVELS = [
  { id: 'one copy of each', inputs: { weapon_stars: 0, matrix_stars: 0 }, when: 'You own one copy of each weapon and matrix.' },
  { id: '3-star weapons', inputs: { weapon_stars: 3, matrix_stars: 1 }, when: 'Your weapons have 3 stars and your matrices 1 star.' },
  { id: 'full stars', inputs: { weapon_stars: 6, matrix_stars: 3 }, when: 'Your weapons have 6 stars and your matrices 3 stars.' },
]
/** Both off-hand weapons are tried in every pair, then the matrices of one weapon at a time and the trait, until nothing improves. */
function search(w: Work, start: BuildConfig) {
  const index = indexItems(w.all), of = (kind: string) => w.items.filter((i) => i.kind === kind), slot = (id: string) => w.adapter.slots.find((s) => s.id === id)!
  let evaluations = 0
  const score = (c: BuildConfig) => (evaluations++, evaluateContext(w.adapter, contextFrom(c, index, w.aux)).result.metrics[w.spec.objective] ?? 0), put = (c: BuildConfig, o: Record<string, string | null>): BuildConfig => ({ ...c, slots: { ...c.slots, ...o } })
  const main = index.get(start.slots['weapon-1']!)!, element = main.data!.element as string, allowed = (i: GameItem) => w.adapter.accepts!(contextFrom(start, index, w.aux), slot('weapon-2'), i)
  const useful = (i: GameItem) => (i.data!.buffs as { parts: { elements?: string[] }[] }[]).some((b) => b.parts.some((p) => !p.elements || p.elements.includes(element)))
  const weapons = of('weapon').filter(allowed), matrices = of('matrix').filter(useful), traits = of('trait').filter(useful), pairs: [string, string][] = []
  weapons.forEach((a, n) => weapons.slice(n + 1).forEach((b) => { if (a.data!.unique !== b.data!.unique) pairs.push([a.id, b.id]) }))
  const sets = matrices.flatMap((a, n) => matrices.slice(n).map((b): [string, string] => [a.id, b.id]))
  const best = (c: BuildConfig, options: Record<string, string | null>[]) => { let top = c, value = score(c); for (const o of options) { const next = put(c, o), v = score(next); if (v > value + 1e-9) { top = next; value = v } } return { c: top, value } }
  const partners = pairs.map(([a, b]) => ({ 'weapon-2': a, 'weapon-3': b })), wear = [1, 2, 3].map((n) => sets.map(([a, b]) => ({ [`matrix-${n}-1`]: a, [`matrix-${n}-2`]: b })))
  const starts = partners.map((o) => put(start, o)).map((c) => ({ c, v: score(c) })).sort((a, b) => b.v - a.v).slice(0, 4)
  let result = { c: start, value: -Infinity }
  for (const s of starts) {
    let now = { c: s.c, value: s.v }
    for (let round = 0; round < 4; round++) {
      const before = now.value
      for (const options of [...wear, traits.map((t) => ({ trait: t.id })), partners]) now = best(now.c, options)
      if (now.value <= before + 1e-9) break
    }
    if (now.value > result.value + 1e-9) result = now
  }
  return { config: result.c, evaluations, exhaustive: false }
}

export const towerOfFantasy: GameBuilds = {
  specs(d) {
    // The plain form of a weapon with several forms has no element of its own.
    return d.items.filter((i) => i.kind === 'weapon' && (i.data!.elements as string[]).length).flatMap((i) => LEVELS.map((l): Quick => ({
      title: `${i.name}: ${l.id}`, category: (i.data!.element as string).toLowerCase(), objective: 'damage', equip: { 'weapon-1': i.id }, inputs: l.inputs, summary: `The weapons, matrices and trait that multiply the ${(i.data!.element as string).toLowerCase()} damage of ${i.name} most, with ${l.id}.`, when: l.when,
      avoid: i.type === 'Support' ? 'You need healing. This build raises only damage, because the source has no healing numbers.' : i.type === 'Defense' ? 'You need to hold the enemy. This build raises only damage, because the source has no survival numbers.' : 'You cannot keep the buffs active. The search counts every buff as always on.',
      adapt: 'Replace a weapon or matrix you do not own with the next best for the same element.',
    })))
  },
  plan: { search, stages: () => [], steps: ['Every buff counts as always active and at full stacks.', 'Check in the game which matrices also work on an off-hand weapon.'] },
}

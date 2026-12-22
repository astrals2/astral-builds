import type { BuildConfig, GameItem } from '../../../src/core/types'
import { contextFrom, defaultConfig, evaluateContext, indexItems } from '../../../src/core/engine'
import { optimize } from '../../../src/core/optimizer'
import { getAdapter } from '../../../src/games/registry'
import type { Work } from '../derive'
import type { GameBuilds, Quick } from '.'

const TYPES = ['stab', 'slash', 'crush'], s = (i: GameItem, k: string) => i.stats[k] ?? 0
const best = (i: GameItem) => Math.max(...TYPES.map((t) => s(i, `${t}_attack`)))
/** The weapons each goal may use. */
const WEAPON: Record<string, (i: GameItem) => boolean> = {
  ...Object.fromEntries(TYPES.map((t) => [t, (i: GameItem) => s(i, `${t}_attack`) > 0 && s(i, `${t}_attack`) === best(i) && s(i, 'ranged_attack') <= best(i)])),
  bow: (i) => /bow\b/i.test(i.name) && !/crossbow/i.test(i.name) && s(i, 'ranged_attack') > 0, crossbow: (i) => /crossbow|ballista/i.test(i.name), thrown: (i) => s(i, 'ranged_attack') > best(i) && !/bows?\b|ballista|atlatl/i.test(i.name), magic: (i) => s(i, 'magic_attack') > 0,
}
const GOALS: [id: string, title: string, category: string, objective: string, when: string][] = [
  ['stab', 'Stab', 'melee', 'dps', 'The target is weak to stab attacks.'], ['slash', 'Slash', 'melee', 'dps', 'The target is weak to slash attacks.'], ['crush', 'Crush', 'melee', 'dps', 'The target is weak to crush attacks.'], ['bow', 'Bow', 'ranged', 'dps', 'You must stay out of reach.'], ['crossbow', 'Crossbow or ballista', 'ranged', 'dps', 'You must stay out of reach.'], ['thrown', 'Thrown weapon or blowpipe', 'ranged', 'dps', 'You want fast ranged attacks.'], ['magic', 'Magic', 'magic', 'spell_damage', 'You attack with spells.'],
  ['tank-melee', 'Melee defence', 'defence', 'melee_defence', 'Something hits you with melee.'], ['tank-ranged', 'Ranged defence', 'defence', 'ranged_defence', 'Something hits you with ranged attacks.'], ['tank-magic', 'Magic defence', 'defence', 'magic_defence', 'Something hits you with magic.'], ['prayer', 'Prayer bonus', 'prayer', 'prayer', 'You want prayers to last longer.'],
]
/** A weapon decides the attack type, the free hand and the ammunition, so each good weapon gets its own search. */
function search(w: Work, start: BuildConfig) {
  if (w.spec.equip.weapon) return optimize(w.adapter, start, w.items, w.aux, { objective: w.spec.objective, slots: w.adapter.slots.map((x) => x.id).filter((x) => x !== 'weapon'), maxEvaluations: 12_000 })
  const index = indexItems(w.all), ctx = contextFrom(start, index, w.aux), slots = w.adapter.slots.map((x) => x.id), slot = w.adapter.slots.find((x) => x.id === 'weapon')!
  const wear = (i: GameItem) => ({ ...start, slots: { ...start.slots, weapon: i.id } }), value = (c: BuildConfig) => evaluateContext(w.adapter, contextFrom(c, index, w.aux)).result.metrics[w.spec.objective] ?? 0
  const weapons = w.items.filter((i) => i.kind === 'weapon' && w.adapter.accepts!(ctx, slot, i)).map((i) => ({ i, v: value(wear(i)) })).sort((a, b) => b.v - a.v).slice(0, 14)
  const runs = weapons.map(({ i }) => optimize(w.adapter, wear(i), w.items, w.aux, { objective: w.spec.objective, slots: slots.filter((x) => x !== 'weapon'), maxEvaluations: 12_000 }))
  const top = runs.reduce((a, b) => ((b.score ?? 0) > (a.score ?? 0) + 1e-9 ? b : a))
  return { ...top, evaluations: runs.reduce((n, r) => n + r.evaluations, 0) }
}
export const oldSchoolRunescape: GameBuilds = {
  specs(d) {
    const adapter = getAdapter('old-school-runescape')!, base = defaultConfig(adapter), index = indexItems(d.items), alone = (i: GameItem, metric: string) => evaluateContext(adapter, contextFrom({ ...base, slots: { ...base.slots, weapon: i.id } }, index, d.aux)).result.metrics[metric] ?? 0
    const avoid = 'Trusting it for weapons with passive effects: the numbers leave those out.', adapt = 'Quests and prices are not in the data. If you lack a piece, take the next one with the same bonus.', plain = (n: string) => n.replace(/ \([^)]*\)| 100$/g, '')
    const with_ = (id: string) => ({ bow: 'a bow', crossbow: 'a crossbow or ballista', thrown: 'a thrown weapon or blowpipe', magic: 'spells' })[id] ?? `a weapon that attacks with ${id}`
    return GOALS.flatMap(([id, title, category, objective, when]): Quick[] => {
      const fits = WEAPON[id], pool = (i: GameItem) => i.kind !== 'weapon' || (fits?.(i) ?? true), shared = { category, objective, avoid, adapt }, does = objective === 'dps' ? 'damage per second' : id === 'magic' ? 'spell damage that lands' : title.toLowerCase()
      const seen = new Set<string>(), weapons = fits ? d.items.filter((i) => i.kind === 'weapon' && fits(i)).map((i) => ({ i, v: alone(i, objective) })).sort((a, b) => b.v - a.v || a.i.name.length - b.i.name.length).filter(({ i }) => { const keys = [plain(i.name), JSON.stringify(i.stats)], old = keys.some((k) => seen.has(k)); keys.forEach((k) => seen.add(k)); return !old }).slice(0, 12) : []
      return [
        { ...shared, title, equip: {}, pool, summary: `The highest ${does}${fits ? ` with ${with_(id)}` : ''} at level 99.`, when },
        ...(fits ? [{ ...shared, title: `${title}: target with high defence`, equip: {}, pool, inputs: { target_defence: 300, target_bonus: 200 }, summary: `The highest ${does} with ${with_(id)} against a target with 300 Defence and a bonus of 200.`, when: 'You miss often.' }] : []),
        ...weapons.map(({ i }): Quick => ({ ...shared, title: `${i.name}: ${title.toLowerCase()}`, equip: { weapon: i.id }, summary: `Gear for ${i.name} with the highest ${does} at level 99.`, when })),
      ]
    })
  },
  plan: { search, stages: () => { const all = ['shield', 'ammo', 'head', 'cape', 'neck', 'body', 'legs', 'hands', 'feet', 'ring', 'weapon']; return [{ objective: 'dps', slots: all, why: 'Adds damage per second' }, { objective: 'melee_defence', slots: all, why: 'Raises melee defence' }, { objective: 'prayer', slots: all, why: 'Raises the prayer bonus' }, { objective: 'magic_defence', slots: all, why: 'Raises magic defence' }, { objective: 'ranged_defence', slots: all, why: 'Raises ranged defence' }] }, steps: ['Each good weapon got its own search, and the best result was kept.', 'Unless the build says otherwise, the target has 100 Defence and a bonus of 50.'] },
}

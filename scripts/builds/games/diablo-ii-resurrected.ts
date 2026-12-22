import type { GameItem } from '../../../src/core/types'
import { TREES } from '../../../src/games/diablo-ii-resurrected'
import type { GameBuilds, Quick } from '.'
import { climb } from '../climb'

/** Level, difficulty, and what we ask for: lowest resistance and cast rate. These limits are our choice. */
const STEPS = [{ level: 30, difficulty: 'normal', res: 30, fcr: 20 }, { level: 60, difficulty: 'nightmare', res: 40, fcr: 40 }, { level: 90, difficulty: 'hell', res: 75, fcr: 75 }]
const hands = (h: string) => (i: GameItem) => i.kind !== 'weapon' || (i.data!.weapon as { hands: string }).hands === h
export const diablo2Resurrected: GameBuilds = {
  specs: () => Object.entries(TREES).flatMap(([cls, trees], c) => STEPS.flatMap((s): Quick[] => {
    const who = `${cls[6]!.toUpperCase()}${cls.slice(7)}`, end = s.level === 90, where = `${s.difficulty[0]!.toUpperCase()}${s.difficulty.slice(1)}`, points = { metric: 'points_vit', min: 0 }, res = { metric: 'res_lowest', min: s.res }
    const shared = { equip: { class: cls }, inputs: { level: s.level, difficulty: s.difficulty }, limits: [points, res], avoid: 'Copying it before you have the items: each one is found or made on its own.', adapt: 'Fill empty sockets with what you miss, then replace one item at a time.' }, tag = (id: string) => (end ? id : 'levelling')
    return [
      ...trees.map((t, i): Quick => ({ ...shared, title: `${who} ${t}: level ${s.level}`, category: tag('skills'), objective: 'tree_skills', inputs: { ...shared.inputs, tree: String(c * 3 + i) }, limits: [points, res, { metric: 'fcr', min: s.fcr }], summary: `Items that add the most levels to ${t} skills at level ${s.level}, with at least ${s.res}% fire, cold and lightning resistance in ${where} and ${s.fcr}% faster cast rate.`, when: `Your main skills are in the ${t} tree.` })),
      ...(['one-handed', 'two-handed', 'ranged'] as const).map((h): Quick => ({ ...shared, title: `${who} ${h} weapon: level ${s.level}`, category: tag('weapon'), objective: 'weapon_damage', pool: hands(h), summary: `The hardest ${h} weapon hit at level ${s.level}, with at least ${s.res}% fire, cold and lightning resistance in ${where}.`, when: 'Your damage comes from the weapon and not from spells.' })),
      ...(end ? [
        { ...shared, title: `${who}: magic find`, category: 'magic-find', objective: 'mf', summary: `The most magic find, with at least 75% fire, cold and lightning resistance in Hell.`, when: 'You kill fast enough already and want better drops.' },
        { ...shared, title: `${who}: tank`, category: 'tank', objective: 'ehp', summary: 'The most effective life against physical hits, with at least 75% fire, cold and lightning resistance in Hell.', when: 'You die too often, or play Hardcore.' },
      ] : []),
    ]
  })),
  plan: { search: climb({ sets: 4, top: 15, also: ['life'], evaluations: 8_000 }), stages: (w) => { const all = w.adapter.slots.map((s) => s.id); return [{ objective: 'life', slots: all, why: 'Raises life' }, { objective: 'res_lowest', slots: all, why: 'Raises resistances' }, { objective: 'mf', slots: all, why: 'Raises magic find' }] }, steps: ['Points go to strength and dexterity only as far as the items need. The rest go to vitality.'] },
}

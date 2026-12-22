import { CLASSES } from '../../../src/games/wakfu'
import type { GameBuilds, Quick } from '.'
import { climb } from '../climb'

/** Item levels come in steps in this game. */
const LEVELS = [20, 35, 50, 65, 80, 95, 110, 125, 140, 155, 170, 185, 200, 215, 230, 245]
const need = (l: number) => (l >= 200 ? { ap: 11, mp: 5 } : l >= 110 ? { ap: 10, mp: 4 } : l >= 50 ? { ap: 8, mp: 4 } : { ap: 7, mp: 3 })
const STYLES: [string, string, string, string, string][] = [
  ['melee', 'melee damage', 'melee', 'melee', 'You fight next to the enemy.'], ['melee-rear', 'damage from behind', 'melee', 'melee-rear', 'You can stay behind the enemy.'], ['melee-berserk', 'berserk damage', 'melee', 'melee-berserk', 'You fight below half health.'], ['distance', 'distance damage', 'distance', 'distance', 'You fight from a distance.'], ['healing', 'healing', 'healing', 'healing', 'You heal the team.'],
]
const quick = (l: number, who: string, cls?: string, only?: string[]): Quick[] => {
  const n = need(l), limits = [{ metric: 'ap', min: n.ap }, { metric: 'mp', min: n.mp }], same = cls ? ' The numbers are the same for every class.' : ' It suits every class that plays this way.', own = { level: l, ...(cls && { class: cls }) }, base = { equip: {}, limits, inputs: own, avoid: 'Copying it if you have not rolled the elements you play on each item.' }
  return [
    ...STYLES.filter(([id]) => !only || only.includes(id)).map(([, name, category, style, when]): Quick => ({ ...base, title: `${who}: ${name}`, category, objective: 'power', inputs: { ...own, style }, summary: `Equipment for the most ${name} at level ${l}, with at least ${n.ap} AP and ${n.mp} MP, for two elements.${same}`, when })),
    { ...base, title: `${who}: tank`, category: 'tank', objective: 'ehp', summary: `Equipment for the most effective health at level ${l}, with at least ${n.ap} AP and ${n.mp} MP.${same}`, when: 'You take hits for the team.' },
  ]
}
export const wakfu: GameBuilds = {
  specs: () => [...LEVELS.flatMap((l) => quick(l, `Level ${l}`)), ...CLASSES.flatMap((c) => quick(245, c, c, ['melee', 'distance']))],
  plan: { search: climb({ sets: 0, top: 20 }), stages: (w) => [{ objective: 'ehp', slots: w.adapter.slots.map((s) => s.id), why: 'Raises effective health' }], steps: ['Only equipment is chosen: no characteristic points, runes or sublimations.'] },
}

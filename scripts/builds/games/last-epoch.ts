import type { GameBuilds, Quick } from '.'
import { climb } from '../climb'

const DEFENCE = 'Passives and affixes will add most of your real damage and defence.'
export const lastEpoch: GameBuilds = {
  specs(d) {
    return d.items.filter((i) => i.kind === 'skill').flatMap((s): Quick[] => {
      const hits = Object.keys(s.data!.damage as object).length > 0, minion = (s.data!.tags as string[]).includes('minion'), objective = hits ? 'dps' : 'increased', what = hits ? 'damage per second' : minion ? 'increased minion damage' : 'increased damage'
      const shared = { category: s.type!.toLowerCase(), objective, equip: { skill: s.id }, avoid: DEFENCE, adapt: 'These are unique items at a middle roll. If you lack one, use a rare or exalted item with the affixes your skill wants.' }
      return [
        { ...shared, title: `${s.name}: damage`, summary: `Unique items with the most ${what} for ${s.name}.`, when: 'Your resistances already come from affixes, idols and passives.' },
        { ...shared, title: `${s.name}: damage and resistances`, limits: [{ metric: 'resistances', min: 250 }], summary: `The most ${what} for ${s.name} with at least 250% resistance in total from unique items, counting no more than 75% of each type.`, when: 'You still need resistances.' },
        { ...shared, title: `${s.name}: damage and health`, limits: [{ metric: 'health', min: 1900 }], summary: `The most ${what} for ${s.name} with at least 1,900 health at level 100 from unique items and base health.`, when: 'You die to single large hits.' },
      ]
    })
  },
  plan: { search: climb({ top: 14, evaluations: 12_000 }), stages: (w) => ['health', 'resistances', 'armor', 'dodge', 'ward', 'mana'].map((objective) => ({ objective, slots: w.adapter.slots.map((x) => x.id), why: `Raises ${objective === 'dodge' ? 'dodge rating' : objective === 'ward' ? 'ward per second' : objective}` })), steps: ['Unique items count at the middle of each range.', 'Lines with a condition were not counted.'] },
}

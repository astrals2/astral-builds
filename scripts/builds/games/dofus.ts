import type { GameBuilds, Quick } from '.'
import { climb } from '../climb'

const ELEMENT: Record<string, string> = { earth: 'strength', fire: 'intelligence', water: 'chance', air: 'agility' }
export const dofus: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'class').flatMap((c): Quick[] => {
    const spells = c.data!.spells as Record<string, unknown[]>, equip = { class: c.id }
    return [
      ...Object.keys(ELEMENT).filter((e) => (spells[e]?.length ?? 0) >= 2).map((e): Quick => ({ title: `${c.name}: ${e} damage`, category: e, objective: 'turn', equip, inputs: { element: e, scrolls: true, [`points_${ELEMENT[e]}`]: 398 }, limits: [{ metric: 'mp', min: 6 }], summary: `Equipment for the best turn of ${e} spells at level 200, with 6 MP.`, when: `You play ${c.name} with ${e} spells.`, avoid: 'Expecting to survive long fights without a team: health was not part of the goal.', adapt: 'Swap a trophy for resistance or Vitality when you die too fast.' })),
      { title: `${c.name}: tank`, category: 'tank', objective: 'ehp', equip, inputs: { scrolls: true, points_vitality: 995 }, limits: [{ metric: 'mp', min: 6 }, { metric: 'ap', min: 10 }], summary: 'Equipment for the most effective health at level 200, with at least 10 AP and 6 MP.', when: 'Your role is to take hits for the team.', avoid: 'Playing alone: damage was not part of the goal.', adapt: 'Match the resistances to the element of the enemy.' },
    ]
  }),
  plan: { search: climb({ also: ['ap'] }), stages: () => [{ objective: 'ehp', slots: ['shield', 'pet', 'weapon'], why: 'Raises effective health' }], steps: ['The build is for level 200, with 100 points from scrolls in every characteristic.', 'The search started from an empty build and from the best complete sets.'] },
}

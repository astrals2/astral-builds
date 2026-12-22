import type { GameBuilds, Quick } from './games'

/** Life and resistance asked from unique items in the sturdier version. Our choice. */
const STURDY = [{ metric: 'life', min: 250 }, { metric: 'res_total', min: 100 }]
export const exileBuilds = (): GameBuilds => ({
  specs: (d) => d.items.filter((i) => i.kind === 'skill').flatMap((s): Quick[] => {
    const shared = { category: s.data!.attack ? 'attack' : 'spell', objective: 'dps', equip: { skill: s.id }, avoid: 'Reading the damage as what your character will do: the passive tree is not counted.', adapt: 'Get the support gems first. Then take the unique items one at a time, or rare items that cover what you miss.' }
    return [
      { ...shared, title: `${s.name}: most damage`, summary: `Five support gems and unique items for the most damage per second with ${s.name}.`, when: 'Your survival already comes from the passive tree or other sources.' },
      { ...shared, title: `${s.name}: sturdy`, limits: STURDY, summary: `Five support gems and unique items for ${s.name}, with at least ${STURDY[0]!.min} life and ${STURDY[1]!.min}% total elemental resistance from items.`, when: 'You need life and resistances from your equipment.' },
    ]
  }),
  fill: [['life', 'Raises life'], ['res_total', 'Raises resistances'], ['energy_shield', 'Raises energy shield'], ['armour', 'Raises armour'], ['evasion', 'Raises evasion']],
})

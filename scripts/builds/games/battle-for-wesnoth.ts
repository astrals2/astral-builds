import type { GameBuilds, Quick } from '.'

const GOALS = [{ id: 'hit points', objective: 'hp', text: 'the most hit points' }, { id: 'melee damage', objective: 'melee', text: 'the most melee damage' }, { id: 'ranged damage', objective: 'ranged', text: 'the most ranged damage' }, { id: 'mobility', objective: 'movement', text: 'the most movement points' }]

export const battleForWesnoth: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'faction').flatMap((f) => GOALS.map((g): Quick => ({
    title: `${f.name}: ${g.id}`, category: 'recruit', objective: g.objective, equip: { class: f.id },
    summary: `First recruits of the ${f.name} with ${g.text} for 100 gold.`, when: `Your opening needs ${g.text}.`,
    avoid: 'The map or the enemy faction calls for particular resistances or terrain: neither is counted.', adapt: 'Swap one unit for another of similar cost to cover what the enemy recruits.',
  }))),
  fill: [['hp', 'Adds hit points with the remaining gold'], ['movement', 'Adds movement with the remaining gold']],
}

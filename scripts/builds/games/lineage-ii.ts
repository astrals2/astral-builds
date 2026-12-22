import type { GameBuilds, Quick } from '.'

const GRADES = ['none', 'd', 'c', 'b', 'a', 's']
const GOALS = [{ id: 'physical damage', category: 'damage', objective: 'weapon_output', text: 'the most physical attack over time' }, { id: 'magic attack', category: 'damage', objective: 'm_atk', text: 'the most magic attack' }, { id: 'physical defense', category: 'survival', objective: 'p_def', text: 'the most physical defense' }, { id: 'magic defense', category: 'survival', objective: 'm_def', text: 'the most magic defense' }]
export const lineage2: GameBuilds = {
  specs(d) {
    const types = [...new Set(d.items.filter((i) => i.kind === 'weapon' && i.stats.p_atk).map((i) => i.type!))].filter((t) => t !== 'Etc').sort()
    return GRADES.flatMap((grade) => {
      const name = grade === 'none' ? 'No grade' : `${grade.toUpperCase()} grade`, shared = { equip: {}, inputs: { grade }, when: `You can use ${name.toLowerCase()} equipment.`, avoid: 'You rely on set bonuses or enchanting: they are not counted.', adapt: 'If an item is hard to get, take the next best one for the same place.' }
      return [...GOALS.map((g): Quick => ({ ...shared, title: `${name}: ${g.id}`, category: g.category, objective: g.objective, summary: `${name} equipment with ${g.text}.` })),
        ...types.filter((t) => d.items.some((i) => i.type === t && i.data!.grade === GRADES.indexOf(grade))).map((t): Quick => ({ ...shared, title: `${name}: ${t === 'GreatSword' ? 'great sword' : t.toLowerCase()}`, category: 'damage', objective: 'weapon_output', pool: (i) => i.kind !== 'weapon' || i.type === t, summary: `${name} equipment built around a ${t.toLowerCase()} weapon.` }))]
    })
  },
}

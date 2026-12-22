import type { GameBuilds, Quick } from '.'

const LEVELS = [{ level: 20, when: 'You are early in the first act.' }, { level: 50, when: 'You are finishing the campaign.' }, { level: 100, when: 'You are at the highest level.' }]
const GOALS = [{ id: 'damage', category: 'damage', objective: 'dps', text: 'the most weapon damage per second' }, { id: 'armour', category: 'survival', objective: 'armor', text: 'the most armour' }, { id: 'health', category: 'survival', objective: 'health', text: 'the most health from items' }, { id: 'magic find', category: 'farming', objective: 'magic_find', text: 'the most magic find' }]
export const torchlight2: GameBuilds = {
  specs(d) {
    const types = [...new Set(d.items.filter((i) => i.kind === 'weapon').map((i) => i.type!))].sort()
    const shared = { avoid: 'You want skill or pet builds: skills are not counted.', adapt: 'If you lack an item, take the next best one for the same slot. Skills and enchantments add on top.' }
    return LEVELS.flatMap(({ level, when }) => [
      ...d.items.filter((i) => i.kind === 'character').flatMap((c) => GOALS.map((g): Quick => ({ ...shared, title: `${c.name}: ${g.id}, level ${level}`, category: g.category, objective: g.objective, equip: { class: c.id }, inputs: { level }, summary: `Items for the ${c.name} with ${g.text} at level ${level}.`, when }))),
      ...types.map((t): Quick => ({ ...shared, title: `${t === 'Crossbows' ? 'Crossbow' : t}: damage, level ${level}`, category: 'damage', objective: 'dps', equip: { class: 'berserker' }, pool: (i) => i.kind !== 'weapon' || i.type === t, inputs: { level }, summary: `The ${t.toLowerCase()} and gear with the most weapon damage per second at level ${level}.`, when })),
    ])
  },
}

import type { GameBuilds, Quick } from '.'

const MAGIC = ['wizard', 'sage', 'priest'], HYBRID = ['crusader', 'bard-dancer', 'ninja', 'alchemist', 'monk']
const GOALS = [{ id: 'attack', category: 'damage', objective: 'physical', text: 'the most equipment attack' }, { id: 'magic attack', category: 'damage', objective: 'magic', text: 'the most equipment magic attack' }, { id: 'defense', category: 'survival', objective: 'defense', text: 'the most defense' }, { id: 'max HP', category: 'survival', objective: 'max_hp', text: 'the most flat max HP' }]
export const ragnarokOnline: GameBuilds = {
  specs(d) {
    return d.items.filter((i) => i.kind === 'character').flatMap((job) => [{ level: 50, when: 'You have recently changed to your second job.' }, { level: 99, when: 'You are at base level 99.' }].flatMap(({ level, when }) =>
      GOALS.filter((g) => (g.objective !== 'magic' || MAGIC.includes(job.id) || HYBRID.includes(job.id)) && (g.objective !== 'physical' || !MAGIC.includes(job.id))).map((g): Quick => ({ title: `${job.name}: ${g.id}, level ${level}`, category: g.category, objective: g.objective, equip: { class: job.id }, inputs: { level }, summary: `Equipment for the ${job.name} with ${g.text} at base level ${level}.`, when, avoid: 'You rely on cards, refining or skill bonuses: they are not counted.', adapt: 'Slot cards into pieces that have card slots. If an item is hard to get, take the next best one.' }))))
  },
}

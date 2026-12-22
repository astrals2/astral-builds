import type { GameBuilds, Quick } from '.'
import type { GameItem } from '../../../src/core/types'

const elements = (i: GameItem) => i.data!.elements as string[]
const WORK = ['handiwork', 'gathering', 'logging', 'transport', 'planting', 'medicine', 'mining', 'watering', 'kindling', 'farming', 'cooling', 'generating']
export const palworld: GameBuilds = {
  specs(d) {
    const shared = { equip: {}, adapt: 'Swap in the Pals you already have, taking the next best value.' }
    const names = [...new Set(d.items.flatMap(elements))].sort()
    return [
      ...names.flatMap((e): Quick[] => [{ id: 'attack', objective: 'attack', text: 'the highest ranged attack' }, { id: 'defense', objective: 'defense', text: 'the highest defense' }, { id: 'HP', objective: 'hp', text: 'the most HP' }].map((g) => ({ ...shared, title: `${e} team: ${g.id}`, category: 'combat', objective: g.objective, pool: (i) => elements(i).includes(e), summary: `Five ${e} Pals with ${g.text}.`, when: `You are fighting something weak to ${e}.`, avoid: 'The enemy resists this element.' }))),
      ...WORK.map((w): Quick => ({ ...shared, title: `Base work: ${w}`, category: 'base', objective: w, summary: `Five Pals with the highest total ${w} level.`, when: `Your base is short of ${w}.`, avoid: 'You need fighters.' })),
      { ...shared, title: 'Fastest mounts', category: 'travel', objective: 'ride_speed', summary: 'Five saddled Pals with the highest sprint speed.', when: 'You travel long distances.', avoid: 'You need a flyer or swimmer in particular: check the travel type.' },
      { ...shared, title: 'Toughest team', category: 'combat', objective: 'hp', summary: 'Five Pals with the most HP, of any element.', when: 'You want your team to survive.', avoid: 'The fight depends on element advantage.' },
      { ...shared, title: 'Strongest ranged team', category: 'combat', objective: 'attack', summary: 'Five Pals with the highest ranged attack, of any element.', when: 'No element advantage applies.', avoid: 'The fight depends on element advantage.' },
    ]
  },
}

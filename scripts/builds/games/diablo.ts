import type { GameBuilds, Quick } from '.'

const GOALS = [['weapon_hit', 'weapon hit'], ['armor', 'armor class'],['to_hit', 'chance to hit'], ['life', 'life'], ['mana', 'mana']] as const

export const diablo: GameBuilds = {
  fill: [['armor', 'Raises armor class where the main goal is indifferent.'], ['resistance_total', 'Raises resistances where the main goal is indifferent.']],
  specs: (d) => d.items.filter((i) => i.kind === 'class').flatMap((hero) => GOALS.map(([stat, label]): Quick => ({
    title: `${hero.name}: best ${label}`, category: 'statistic', objective: stat, equip: { class: hero.id },
    summary: `Unique and base items the ${hero.name} can wear, chosen for the best ${label}.`,
    when: `You want the best ${label} from items.`, avoid: 'You rely on random magic items, which are not counted.', adapt: 'Unique items are rare drops: replace one you do not have with the next best in the list of that slot.',
  }))),
}

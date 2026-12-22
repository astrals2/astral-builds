import type { GameBuilds, Quick } from '.'

const GOALS = [['damage_per_second', 'damage per second'], ['damage_max', 'maximum damage'], ['swings_per_second', 'swing speed']] as const

export const ultimaOnline: GameBuilds = {
  fill: [['physical', 'Raises physical resistance where the main goal is indifferent.']],
  specs: (d) => d.items.filter((i) => i.kind === 'skill').flatMap((skill) => GOALS.map(([stat, label]): Quick => ({
    title: `${skill.name}: best ${label}`, category: 'statistic', objective: stat, equip: { class: skill.id },
    summary: `The ${skill.name} weapon with the best base ${label}, with armor for physical resistance.`,
    when: `You want the best base ${label}.`, avoid: 'Your weapon has magic properties or a special material, which are not counted.', adapt: 'Replace items you do not own with the next best in the list of each slot.',
  }))),
}

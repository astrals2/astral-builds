import type { GameBuilds, Quick } from '.'

const LABELS: Record<string, string> = { damage_max: 'maximum damage', magic_power: 'magic power', attack_speed: 'attack speed' }
const FIGHTER = ['damage_max', 'attack_speed'], CASTER = ['magic_power']
/** What each class line is played for. Defense has no goal of its own: every build already fills the armor with the most. */
const GOALS: Record<string, string[]> = { 'grand-master': CASTER, 'blade-master': FIGHTER, 'high-elf': FIGHTER, 'duel-master': [...FIGHTER, 'magic_power'], 'lord-emperor': FIGHTER, 'dimension-master': CASTER, 'fist-master': FIGHTER }

export const muOnline: GameBuilds = {
  fill: [['defense', 'Raises defense where the main goal is indifferent.'], ['damage_max', 'Raises maximum damage where the main goal is indifferent.']],
  specs: (d) => d.items.filter((i) => i.kind === 'class').flatMap((who) => GOALS[who.id]!.map((stat): Quick => ({
    title: `${who.name}: most ${LABELS[stat]}`, category: 'statistic', objective: stat, equip: { class: who.id },
    summary: `The Season 6 equipment with the most ${LABELS[stat]} for the ${who.name}.`,
    when: `You want as much ${LABELS[stat]} as possible.`, avoid: 'You care about item options or set bonuses, which are not counted.', adapt: 'Replace items you do not own with the next best in the list of each slot.',
  }))),
}

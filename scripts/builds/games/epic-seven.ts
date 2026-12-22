import type { GameBuilds, Quick } from '.'
import { rolling } from '../rolling'

export const epicSeven: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'hero').flatMap((c) => {
    const base = { category: c.type!.toLowerCase().replace(' ', '-'), equip: { hero: c.id }, avoid: 'Copying it for a hero whose skills grow with Health, Defense or Speed, or who needs a set that is not in the data.' }
    const damage: Quick = { ...base, title: `${c.name}: damage`, objective: 'average_speed', summary: 'Artifact, sets, main stats and substats for the most Attack damage over time.', when: 'The hero’s job is to deal damage.' }
    const speed: Quick = { ...base, title: `${c.name}: speed`, objective: 'spd', summary: 'The highest Speed the gear allows, then Effective Health.', when: 'The hero has to act first.' }
    const durable: Quick = { ...base, title: `${c.name}: durable`, objective: 'ehp', summary: 'The most Effective Health the gear allows.', when: 'The hero has to survive several turns.' }
    return ['Knight', 'Soul Weaver'].includes(c.type!) ? [durable, speed] : [damage, speed]
  }),
  fill: [['ehp', 'Raises Effective Health'], ['spd', 'Raises Speed'], ['average', 'Raises average damage'], ['effect_res', 'Raises Effect Resistance']],
  plan: { search: rolling([{ rolls_crit_rate: 10, rolls_crit_dmg: 10, rolls_atk_pct: 6, rolls_spd: 6 }, { rolls_hp_pct: 12, rolls_def_pct: 12, rolls_spd: 8 }]), inputs: { rolls_fixed: 2 }, steps: ['Gear is level 85 at +15, with 2 rolls in every substat and 32 more placed by the search.'] },
}

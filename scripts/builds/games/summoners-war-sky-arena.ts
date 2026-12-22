import type { GameBuilds, Quick } from '.'
import { rolling } from '../rolling'

export const summonersWar: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'monster').flatMap((c) => {
    const base = { category: c.type!.toLowerCase(), equip: { monster: c.id }, avoid: 'Copying it for a monster whose skills grow with HP, DEF or SPD, or that needs Violent or Will: neither is counted.' }
    const damage: Quick = { ...base, title: `${c.name}: damage`, objective: 'average_speed', summary: 'Rune sets, main stats and substats for the most ATK damage over time.', when: 'The monster’s job is to deal damage.' }
    const speed: Quick = { ...base, title: `${c.name}: speed`, objective: 'spd', summary: 'The highest SPD the runes allow, then effective HP.', when: 'The monster has to act first.' }
    const durable: Quick = { ...base, title: `${c.name}: durable`, objective: 'ehp', summary: 'The most effective HP the runes allow.', when: 'The monster has to survive several turns.' }
    return c.type === 'Attack' ? [damage, speed] : c.type === 'Support' ? [speed, durable] : [durable, damage]
  }),
  fill: [['ehp', 'Raises effective HP'], ['spd', 'Raises SPD'], ['average', 'Raises average damage'], ['resistance', 'Raises Resistance']],
  plan: { search: rolling([{ rolls_crit_rate: 12, rolls_crit_dmg: 8, rolls_spd: 6 }, { rolls_hp_pct: 12, rolls_def_pct: 12, rolls_spd: 2 }]), inputs: { rolls_fixed: 2 }, steps: ['Runes are 6-star at +15, with 2 rolls in every substat and 26 more placed by the search.'] },
}

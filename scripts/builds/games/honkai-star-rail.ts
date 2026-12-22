import type { GameBuilds, Quick } from '.'
import { rolling } from '../rolling'

const WORD: Record<string, string> = { atk: 'ATK', hp: 'HP', def: 'DEF' }
export const honkaiStarRail: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'character').flatMap((c) => {
    // Traces are the stats the game itself gives the character, so they show what the character uses.
    const s = c.stats, scaling = (['atk', 'hp', 'def'] as const).reduce((a, b) => ((s[`${b}_pct`] ?? 0) > (s[`${a}_pct`] ?? 0) ? b : a)), base = { category: c.type!.toLowerCase().replace(/ /g, '-'), equip: { character: c.id }, inputs: { scaling }, avoid: 'Following it to the last substat: set effects with a condition are not counted and may suit the character better.', adapt: 'If you do not own the light cone, remove it and search that slot again.' }
    const out: Quick[] = [{ ...base, title: `${c.name}: damage`, objective: 'average_speed', summary: `Light cone, sets, main stats and substats for the most damage over time from ${WORD[scaling]}.`, when: 'This character is one of your damage dealers.' }]
    if (s.break_effect) out.push({ ...base, title: `${c.name}: Break Effect`, objective: 'break_effect', summary: 'The highest Break Effect the pieces allow.', when: 'The character’s damage comes from Weakness Break.' })
    if (c.type === 'Abundance') out.push({ ...base, title: `${c.name}: healing`, objective: 'heal', summary: `The most healing from ${WORD[scaling]}.`, when: 'This character keeps the team alive.' })
    else if (['Harmony', 'Nihility', 'Remembrance', 'Elation'].includes(c.type!)) out.push({ ...base, title: `${c.name}: speed`, objective: 'spd', summary: 'The highest SPD the pieces allow, so support skills come around more often.', when: 'The character supports others and its own damage matters less.' })
    out.push({ ...base, title: `${c.name}: durable`, objective: 'ehp', summary: 'The most effective HP the pieces allow.', when: 'The character dies before it can do its work.' })
    return out
  }),
  fill: [['average', 'Raises average damage'], ['ehp', 'Raises effective HP'], ['spd', 'Raises SPD'], ['effect_res', 'Raises Effect RES']],
  plan: {
    search: rolling([{ rolls_crit_rate: 10, rolls_crit_dmg: 10, rolls_atk_pct: 4 }, { rolls_spd: 12, rolls_hp_pct: 12 }, { rolls_break_effect: 12, rolls_def_pct: 12 }]), inputs: { rolls_fixed: 2 },
    steps: ['Relics are 5-star, at level 15, with 2 average rolls in every substat and 24 more placed by the search.', 'Light Cones are at superimposition 1.'],
  },
}

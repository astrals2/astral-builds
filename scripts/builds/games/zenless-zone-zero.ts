import type { GameBuilds, Quick } from '.'
import { rolling } from '../rolling'

export const zenlessZoneZero: GameBuilds = {
  specs: (d) => d.items.filter((i) => i.kind === 'agent').flatMap((c) => {
    const role = String(c.data!.specialty), pool: Quick['pool'] = (i) => i.kind !== 'w-engine' || i.data!.specialty === role
    const base = { category: role, equip: { agent: c.id }, pool, avoid: 'Following it to the last substat: four-piece effects and W-Engine conditions are not counted and may suit the agent better.', adapt: 'If you do not own the W-Engine, remove it and search that slot again.' }
    const damage: Quick = role === 'anomaly' ? { ...base, title: `${c.name}: anomaly damage`, objective: 'anomaly', summary: 'W-Engine, discs, main stats and substats for the most anomaly damage.', when: 'The agent deals damage through Attribute Anomaly and Disorder.' }
      : role === 'rupture' ? { ...base, title: `${c.name}: Sheer damage`, objective: 'sheer', summary: 'W-Engine, discs, main stats and substats for the most Sheer damage.', when: 'The agent is your main damage dealer.' }
        : { ...base, title: `${c.name}: damage`, objective: 'average', summary: 'W-Engine, discs, main stats and substats for the most average damage.', when: 'The agent spends time on the field dealing damage.' }
    const own: Quick[] = role === 'stun' ? [{ ...base, title: `${c.name}: Impact`, objective: 'impact', summary: 'The highest Impact the pieces allow, then damage.', when: 'The agent’s job is to stun the enemy quickly.' }]
      : role === 'support' ? [{ ...base, title: `${c.name}: Energy Regen`, objective: 'energy', summary: 'The highest Energy Regen the pieces allow, then damage.', when: 'The agent supports the team with EX Special Attacks.' }] : []
    return [damage, ...own, { ...base, title: `${c.name}: durable`, objective: 'ehp', summary: 'The most effective HP the pieces allow.', when: 'You are learning a fight and get hit often.' }]
  }),
  fill: [['average', 'Raises average damage'], ['ehp', 'Raises effective HP'], ['energy', 'Raises Energy Regen']],
  plan: {
    search: rolling([{ rolls_crit_rate: 12, rolls_crit_dmg: 12, rolls_atk_pct: 4 }, { rolls_anomaly_proficiency: 12, rolls_atk_pct: 12, rolls_pen: 4 }, { rolls_hp_pct: 12, rolls_def_pct: 12, rolls_hp: 4 }]), inputs: { rolls_fixed: 2 },
    steps: ['Drive Discs are S-rank at level 15, with 2 rolls in every substat and 28 more placed by the search.', 'Only W-Engines of the agent’s specialty were candidates. W-Engines are at rank 1.'],
  },
}

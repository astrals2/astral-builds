import { statGame } from './shared/stat-game'

const URL = 'https://prts.wiki'

export const arknights = statGame({
  slug: 'arknights', adapterVersion: '1.0.0', sourceUrl: URL,
  stats: [
    { id: 'hp', label: 'HP', group: 'defence', digits: 0 },
    { id: 'atk', label: 'Attack', group: 'offence', digits: 0 },
    { id: 'def', label: 'Defence', group: 'defence', digits: 0 },
    { id: 'res', label: 'Resistance', group: 'defence', digits: 0 },
    { id: 'attack_speed', label: 'Attack speed bonus', group: 'offence', digits: 0, objective: false },
    { id: 'interval', label: 'Attack interval (s)', group: 'offence', digits: 2, lowerIsBetter: true, objective: false },
    { id: 'block', label: 'Block count', group: 'defence', digits: 0, objective: false },
    { id: 'cost', label: 'Deployment cost', group: 'cost', digits: 0, lowerIsBetter: true, objective: false },
    { id: 'rarity', label: 'Rarity', group: 'utility', digits: 0, objective: false },
    { id: 'sp_initial', label: 'Initial SP', group: 'utility', digits: 0, objective: false },
    { id: 'sp_cost', label: 'SP cost', group: 'utility', digits: 0, lowerIsBetter: true, objective: false },
    { id: 'duration', label: 'Skill duration (s)', group: 'utility', digits: 0, objective: false },
  ],
  metrics: [{ id: 'atk_per_second', label: 'Attack per second', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 1, objective: true, formula: 'attack-rate' }],
  formulas: [{ id: 'attack-rate', name: 'Attack per second', expression: 'Attack × (1 + attack speed bonus / 100) / attack interval', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'Attack', meaning: 'Operator and module, without skills' }] }],
  derive: (t) => ({ atk_per_second: t.interval ? (t.atk! * (1 + (t.attack_speed ?? 0) / 100)) / t.interval : null }),
  slots: [
    { id: 'class', label: 'Operator', kinds: ['operator'], group: 'Operator', required: true },
    { id: 'skill', label: 'Skill', kinds: ['skill'], group: 'Skill' },
    { id: 'module', label: 'Module', kinds: ['module'], group: 'Module' },
  ],
  kinds: { operator: 'Operators', skill: 'Skills', module: 'Modules' },
  categories: ['Vanguard', 'Guard', 'Defender', 'Sniper', 'Caster', 'Medic', 'Supporter', 'Specialist'].map((label) => ({ id: label.toLowerCase(), label })),
  limitations: ['Stats are for the highest elite stage at maximum level, with full trust and module stage 3. Potential is not included.', 'Skills and talents are not simulated: attack per second is the basic attack, before enemy defence or resistance. For medics it measures healing.', 'Values come from the Chinese server, which is ahead of the global one.', 'These are not builds proven by players.'],
})

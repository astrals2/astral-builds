import type { CalcContext } from '@/core/types'
import { statGame } from './shared/stat-game'
import { substats } from './shared/substats'

const URL = 'https://github.com/frzyc/genshin-optimizer', ELEMENTS = ['electric', 'fire', 'ice', 'physical', 'ether', 'wind']
const rolls = substats([
  { id: 'hp', label: 'HP', roll: 112 }, { id: 'atk', label: 'ATK', roll: 19 }, { id: 'def', label: 'DEF', roll: 15 }, { id: 'hp_pct', label: 'HP%', roll: 3 }, { id: 'atk_pct', label: 'ATK%', roll: 3 }, { id: 'def_pct', label: 'DEF%', roll: 4.8 },
  { id: 'pen', label: 'PEN', roll: 9 }, { id: 'crit_rate', label: 'CRIT Rate', roll: 2.4 }, { id: 'crit_dmg', label: 'CRIT DMG', roll: 4.8 }, { id: 'anomaly_proficiency', label: 'Anomaly Proficiency', roll: 9 },
], { max: 12, perPiece: 2, pieces: ['disc-4', 'disc-5', 'disc-6'], fixed: 3 })

export const zenlessZoneZero = statGame({
  slug: 'zenless-zone-zero', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'agent',
  slots: [
    { id: 'agent', label: 'Agent', kinds: ['agent'], group: 'Agent', required: true }, { id: 'w-engine', label: 'W-Engine', kinds: ['w-engine'], group: 'Agent' },
    { id: 'set-4', label: 'Drive Disc set (4 pieces)', kinds: ['disc-set'], group: 'Drive Discs' }, { id: 'set-2', label: 'Drive Disc set (2 pieces)', kinds: ['disc-set'], group: 'Drive Discs' },
    ...[4, 5, 6].map((n) => ({ id: `disc-${n}`, label: `Disc ${n} main stat`, kinds: [{ 4: 'disc-four', 5: 'disc-five', 6: 'disc-six' }[n]!], group: 'Main stats' })),
  ],
  kinds: { agent: 'Agents', 'w-engine': 'W-Engines', 'disc-set': 'Drive Disc sets', 'disc-four': 'Disc 4 main stats', 'disc-five': 'Disc 5 main stats', 'disc-six': 'Disc 6 main stats' },
  inputs: [{ id: 'enemy_def', label: 'Enemy DEF', group: 'target', type: 'number', default: 953, min: 0, max: 5000 }, ...rolls.inputs],
  stats: [
    { id: 'atk', label: 'ATK', group: 'offence', digits: 0 }, { id: 'crit_rate', label: 'CRIT Rate (%)', group: 'offence' }, { id: 'crit_dmg', label: 'CRIT DMG (%)', group: 'offence' }, { id: 'pen_ratio', label: 'PEN Ratio (%)', group: 'offence' }, { id: 'pen', label: 'PEN', group: 'offence' }, { id: 'dmg', label: 'DMG boost (%)', group: 'offence' }, { id: 'anomaly_proficiency', label: 'Anomaly Proficiency', group: 'offence', digits: 0 }, { id: 'anomaly_mastery', label: 'Anomaly Mastery', group: 'offence', digits: 0 },
    { id: 'hp', label: 'HP', group: 'defence', digits: 0 }, { id: 'def', label: 'DEF', group: 'defence', digits: 0 }, { id: 'impact', label: 'Impact', group: 'utility', digits: 0 }, { id: 'energy', label: 'Energy Regen', group: 'utility', digits: 2 },
  ],
  metrics: [
    { id: 'average', label: 'Average damage of a 100% hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'average' },
    { id: 'anomaly', label: 'Anomaly damage of a 100% proc', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'anomaly' },
    { id: 'sheer', label: 'Average Sheer damage of a 100% hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'sheer' },
    { id: 'ehp', label: 'Effective HP', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'ehp' },
  ],
  formulas: [
    { id: 'average', name: 'Average damage of a 100% hit', expression: 'Damage = ATK × (1 + DMG%) × (1 + min(1, CRIT Rate) × CRIT DMG) × 794 ÷ (794 + Enemy DEF × (1 − PEN Ratio) − PEN)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'DMG%', meaning: 'General boost + boost of the agent’s attribute' }] },
    { id: 'anomaly', name: 'Anomaly damage', expression: 'Damage = ATK × Anomaly Proficiency ÷ 100 × (1 + DMG%) × 794 ÷ (794 + Enemy DEF left)', provenance: 'community', sourceUrl: URL, variables: [], notes: 'The multiplier of each anomaly is the same for every build, so it is left out.' },
    { id: 'sheer', name: 'Sheer damage', expression: 'Damage = (0.3 × ATK + 0.1 × HP) × (1 + DMG%) × (1 + min(1, CRIT Rate) × CRIT DMG)', provenance: 'community', sourceUrl: URL, variables: [], notes: 'Rupture agents ignore enemy DEF.' },
    { id: 'ehp', name: 'Effective HP', expression: 'EHP = HP × (794 + DEF) ÷ 794', provenance: 'community', sourceUrl: URL, variables: [] },
  ],
  statLabels: { base_hp: 'Base HP', base_atk: 'Base ATK', base_def: 'Base DEF', base_impact: 'Base Impact', base_mastery: 'Base Anomaly Mastery', base_energy: 'Base Energy Regen', hp_pct: 'HP (%)', atk_pct: 'ATK (%)', def_pct: 'DEF (%)', anomaly_mastery_pct: 'Anomaly Mastery (%)', impact_pct: 'Impact (%)', energy_pct: 'Energy Regen (%)', daze: 'Daze (%)', shield: 'Shield effect (%)', ...Object.fromEntries(ELEMENTS.map((e) => [`dmg_${e}`, `${e[0]!.toUpperCase()}${e.slice(1)} DMG (%)`])) },
  categories: ['Attack', 'Stun', 'Anomaly', 'Support', 'Defense', 'Rupture', 'Armorer'].map((l) => ({ id: l.toLowerCase(), label: l })),
  limitations: ['Skill multipliers are left out: damage is that of a hit worth 100%.', 'Four-piece Drive Disc effects and W-Engine effects with a condition are text, so they are not in the numbers.', 'Discs are S-rank at level 15. Substats follow the plan in the inputs.', 'Teammates and Mindscape Cinema are left out.'],
  base: (ctx: CalcContext) => { const add = rolls.add(ctx); return { ...add, hp: add.hp! + 2200, atk: add.atk! + 316, def: add.def! + 184 } },
  rules: rolls.rules, allocation: rolls.allocation,
  derive(t, ctx, steps) {
    const n = (k: string) => t[k] ?? 0, agent = ctx.equipped.agent, full = (k: string) => n(`base_${k}`) * (1 + n(`${k}_pct`) / 100) + n(k)
    const atk = full('atk'), hp = full('hp'), def = full('def'), dmg = n('dmg') + (agent ? n(`dmg_${String(agent.data!.element)}`) : 0), crit = 1 + (Math.min(100, n('crit_rate')) * n('crit_dmg')) / 10_000
    const left = Math.max(0, Number(ctx.config.inputs.enemy_def) * (1 - Math.min(100, n('pen_ratio')) / 100) - n('pen')), through = 794 / (794 + left)
    steps.push({ label: 'Damage boost', value: 1 + dmg / 100, format: 'multiplier' }, { label: 'Average critical multiplier', value: crit, format: 'multiplier' }, { label: 'Share of damage after DEF', value: through, format: 'percent' })
    return { atk, hp, def, dmg, impact: n('base_impact') * (1 + n('impact_pct') / 100) + n('impact'), energy: n('base_energy') * (1 + n('energy_pct') / 100) + n('energy'), anomaly_mastery: n('base_mastery') * (1 + n('anomaly_mastery_pct') / 100) + n('anomaly_mastery'),
      average: agent ? atk * (1 + dmg / 100) * crit * through : null, anomaly: agent ? ((atk * n('anomaly_proficiency')) / 100) * (1 + dmg / 100) * through : null, sheer: agent ? (0.3 * atk + 0.1 * hp) * (1 + dmg / 100) * crit : null, ehp: (hp * (794 + def)) / 794 }
  },
})

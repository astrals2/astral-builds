import type { CalcContext } from '@/core/types'
import { statGame } from './shared/stat-game'
import { substats } from './shared/substats'

const URL = 'https://github.com/Xzandro/sw-exporter'
/** 80% of the highest roll of a 6-star rune. */
const rolls = substats([
  { id: 'hp', label: 'HP', roll: 300 }, { id: 'atk', label: 'ATK', roll: 16 }, { id: 'def', label: 'DEF', roll: 16 }, { id: 'hp_pct', label: 'HP%', roll: 6.4 }, { id: 'atk_pct', label: 'ATK%', roll: 6.4 }, { id: 'def_pct', label: 'DEF%', roll: 6.4 },
  { id: 'spd', label: 'SPD', roll: 4.8 }, { id: 'crit_rate', label: 'CRI Rate', roll: 4.8 }, { id: 'crit_dmg', label: 'CRI Dmg', roll: 5.6 }, { id: 'resistance', label: 'Resistance', roll: 6.4 }, { id: 'accuracy', label: 'Accuracy', roll: 6.4 },
], { max: 12, perPiece: 2, pieces: ['rune-2', 'rune-4', 'rune-6'], fixed: 3 })

export const summonersWar = statGame({
  slug: 'summoners-war-sky-arena', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'monster',
  slots: [
    { id: 'monster', label: 'Monster', kinds: ['monster'], group: 'Monster', required: true }, { id: 'set-4', label: 'Rune set (4 runes)', kinds: ['big-set'], group: 'Rune sets' }, { id: 'set-2', label: 'Rune set (2 runes)', kinds: ['small-set'], group: 'Rune sets' },
    { id: 'rune-2', label: 'Rune 2 main stat', kinds: ['rune-two'], group: 'Main stats' }, { id: 'rune-4', label: 'Rune 4 main stat', kinds: ['rune-four'], group: 'Main stats' }, { id: 'rune-6', label: 'Rune 6 main stat', kinds: ['rune-six'], group: 'Main stats' },
  ],
  kinds: { monster: 'Monsters', 'big-set': 'Sets of 4 runes', 'small-set': 'Sets of 2 runes', 'rune-two': 'Rune 2 main stats', 'rune-four': 'Rune 4 main stats', 'rune-six': 'Rune 6 main stats' },
  inputs: rolls.inputs,
  stats: [
    { id: 'atk', label: 'ATK', group: 'offence', digits: 0 }, { id: 'crit_rate', label: 'CRI Rate (%)', group: 'offence' }, { id: 'crit_dmg', label: 'CRI Dmg (%)', group: 'offence' }, { id: 'accuracy', label: 'Accuracy (%)', group: 'offence' },
    { id: 'hp', label: 'HP', group: 'defence', digits: 0 }, { id: 'def', label: 'DEF', group: 'defence', digits: 0 }, { id: 'resistance', label: 'Resistance (%)', group: 'defence' }, { id: 'spd', label: 'SPD', group: 'utility', digits: 0 },
  ],
  metrics: [
    { id: 'average', label: 'Average damage of a 100% ATK hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'average' },
    { id: 'average_speed', label: 'Average damage of a 100% ATK hit, times SPD ÷ 100', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'average' },
    { id: 'ehp', label: 'Effective HP', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'ehp' },
  ],
  formulas: [
    { id: 'average', name: 'Average damage', expression: 'Damage = ATK × (1 + min(1, CRI Rate) × CRI Dmg)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'ATK', meaning: 'Base × (1 + ATK%) + flat' }], notes: 'Before skill multipliers and enemy DEF, which are the same for every rune set.' },
    { id: 'ehp', name: 'Effective HP', expression: 'EHP = HP × (1140 + 3.5 × DEF) ÷ 1000', provenance: 'community', sourceUrl: URL, variables: [] },
  ],
  statLabels: { base_hp: 'Base HP', base_atk: 'Base ATK', base_def: 'Base DEF', base_spd: 'Base SPD', hp_pct: 'HP (%)', atk_pct: 'ATK (%)', def_pct: 'DEF (%)', spd_pct: 'SPD (%)' },
  categories: ['Attack', 'Defense', 'HP', 'Support'].map((l) => ({ id: l.toLowerCase(), label: l })),
  limitations: ['Skill multipliers are left out. Monsters whose damage grows with HP, DEF or SPD need other runes than the damage build shows.', 'Sets that do not raise a stat, such as Violent or Will, are listed but not counted.', 'A set of 4 and a set of 2 are assumed. Three sets of 2 are not modelled.', 'Each substat roll counts 80% of the highest roll. Artifacts, towers, grindstones and leader skills are left out.'],
  base: (ctx: CalcContext) => { const add = rolls.add(ctx); return { ...add, atk: add.atk! + 160, def: add.def! + 160, hp: add.hp! + 2448 } },
  rules: rolls.rules, allocation: rolls.allocation,
  derive(t, ctx, steps) {
    const n = (k: string) => t[k] ?? 0, full = (k: string) => n(`base_${k}`) * (1 + n(`${k}_pct`) / 100) + n(k), atk = full('atk'), hp = full('hp'), def = full('def'), spd = full('spd'), crit = 1 + (Math.min(100, n('crit_rate')) * n('crit_dmg')) / 10_000
    steps.push({ label: 'Average critical multiplier', value: crit, format: 'multiplier' })
    const average = ctx.equipped.monster ? atk * crit : null
    return { atk, hp, def, spd, average, average_speed: average && (average * spd) / 100, ehp: (hp * (1140 + 3.5 * def)) / 1000 }
  },
})

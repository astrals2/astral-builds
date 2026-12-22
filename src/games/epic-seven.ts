import type { CalcContext } from '@/core/types'
import { statGame } from './shared/stat-game'
import { substats } from './shared/substats'

const URL = 'https://github.com/dandancow874/epic7-calc-mobile', PIECES = ['necklace', 'ring', 'boots']
/** One roll is worth 6 points of gear score, with the usual weights: 1 for percentages, 2 for speed, 1.5 for critical chance, 1.125 for critical damage. */
const rolls = substats([
  { id: 'atk_pct', label: 'Attack%', roll: 6 }, { id: 'hp_pct', label: 'Health%', roll: 6 }, { id: 'def_pct', label: 'Defense%', roll: 6 }, { id: 'spd', label: 'Speed', roll: 3 }, { id: 'crit_rate', label: 'Critical Hit Chance', roll: 4 }, { id: 'crit_dmg', label: 'Critical Hit Damage', roll: 16 / 3 }, { id: 'effectiveness', label: 'Effectiveness', roll: 6 }, { id: 'effect_res', label: 'Effect Resistance', roll: 6 },
], { max: 12, perPiece: 2, pieces: PIECES, fixed: 3 })

export const epicSeven = statGame({
  slug: 'epic-seven', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'hero',
  slots: [
    { id: 'hero', label: 'Hero', kinds: ['hero'], group: 'Hero', required: true }, { id: 'artifact', label: 'Artifact', kinds: ['artifact'], group: 'Hero' }, { id: 'set-4', label: 'Gear set (4 pieces)', kinds: ['big-set'], group: 'Gear sets' }, { id: 'set-2', label: 'Gear set (2 pieces)', kinds: ['small-set'], group: 'Gear sets' },
    { id: 'necklace', label: 'Necklace main stat', kinds: ['necklace'], group: 'Main stats' }, { id: 'ring', label: 'Ring main stat', kinds: ['ring'], group: 'Main stats' }, { id: 'boots', label: 'Boots main stat', kinds: ['boots'], group: 'Main stats' },
  ],
  kinds: { hero: 'Heroes', artifact: 'Artifacts', 'big-set': 'Sets of 4 pieces', 'small-set': 'Sets of 2 pieces', necklace: 'Necklace main stats', ring: 'Ring main stats', boots: 'Boots main stats' },
  inputs: [{ id: 'target_def', label: 'Target Defense', group: 'target', type: 'number', default: 1000, min: 0, max: 10000 }, ...rolls.inputs],
  stats: [
    { id: 'atk', label: 'Attack', group: 'offence', digits: 0 }, { id: 'crit_rate', label: 'Critical Hit Chance (%)', group: 'offence' }, { id: 'crit_dmg', label: 'Critical Hit Damage (%)', group: 'offence' }, { id: 'effectiveness', label: 'Effectiveness (%)', group: 'offence' },
    { id: 'hp', label: 'Health', group: 'defence', digits: 0 }, { id: 'def', label: 'Defense', group: 'defence', digits: 0 }, { id: 'effect_res', label: 'Effect Resistance (%)', group: 'defence' }, { id: 'spd', label: 'Speed', group: 'utility', digits: 0 },
  ],
  metrics: [
    { id: 'average', label: 'Average damage of a 100% hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'average' },
    { id: 'average_speed', label: 'Average damage of a 100% hit, times Speed ÷ 100', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'average' },
    { id: 'ehp', label: 'Effective Health', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'ehp' },
  ],
  formulas: [
    { id: 'average', name: 'Average damage', expression: 'Damage = Attack × 1.871 × (1 + min(1, CHC) × (CHD − 1)) ÷ (Target Defense ÷ 300 + 1)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'Attack', meaning: 'Base × (1 + Attack%) + flat' }, { symbol: 'CHC, CHD', meaning: 'Critical Hit Chance and Critical Hit Damage' }] },
    { id: 'ehp', name: 'Effective Health', expression: 'EHP = Health × (Defense ÷ 300 + 1)', provenance: 'community', sourceUrl: URL, variables: [] },
  ],
  statLabels: { base_hp: 'Base Health', base_atk: 'Base Attack', base_def: 'Base Defense', base_spd: 'Base Speed', hp_pct: 'Health (%)', atk_pct: 'Attack (%)', def_pct: 'Defense (%)', spd_pct: 'Speed (%)' },
  categories: ['Knight', 'Warrior', 'Thief', 'Ranger', 'Mage', 'Soul Weaver'].map((l) => ({ id: l.toLowerCase().replace(' ', '-'), label: l })),
  limitations: ['Skill multipliers are left out. Heroes whose damage grows with Health, Defense or Speed need other gear than the damage build shows.', 'Artifact effects are not counted, only their Attack, Health and Defense.', 'Only the sets that raise a stat are in the data: Lifesteal, Counter, Rage and others are missing.', 'Each substat roll is worth 6 points of gear score. Imprints and exclusive equipment are left out.'],
  fits: (ctx, slot, item) => slot.id !== 'artifact' || !ctx.equipped.hero || ['common', ctx.equipped.hero.data!.role].includes(item.data!.role),
  refusal: (ctx, _, item) => `${item.name} is only for the ${item.type} role. ${ctx.equipped.hero!.name} is a ${ctx.equipped.hero!.type}.`,
  base: (ctx: CalcContext) => ({ ...rolls.add(ctx), atk: 525, hp: 2835, def: 310 }),
  rules: rolls.rules, allocation: rolls.allocation,
  derive(t, ctx, steps) {
    const n = (k: string) => t[k] ?? 0, full = (k: string) => n(`base_${k}`) * (1 + n(`${k}_pct`) / 100) + n(k), atk = full('atk'), hp = full('hp'), def = full('def'), spd = full('spd'), crit_dmg = Math.min(350, n('crit_dmg')), crit = 1 + (Math.min(100, n('crit_rate')) / 100) * (crit_dmg / 100 - 1)
    steps.push({ label: 'Average critical multiplier', value: crit, format: 'multiplier' })
    const average = ctx.equipped.hero ? (atk * 1.871 * crit) / (Number(ctx.config.inputs.target_def) / 300 + 1) : null
    return { atk, hp, def, spd, crit_dmg, average, average_speed: average && (average * spd) / 100, ehp: hp * (def / 300 + 1) }
  },
})

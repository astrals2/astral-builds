import type { CalcContext, GameItem } from '@/core/types'
import { statGame, type Totals } from './shared/stat-game'
import { substats } from './shared/substats'

const URL = 'https://github.com/fribbels/hsr-optimizer', PIECES = ['body', 'feet', 'sphere', 'rope'], ELEMENTS = ['physical', 'fire', 'ice', 'lightning', 'wind', 'quantum', 'imaginary']
/** Average value of one 5-star roll, from the game's substat table. */
const rolls = substats([
  { id: 'hp', label: 'HP', roll: 38.1038 }, { id: 'atk', label: 'ATK', roll: 19.0519 }, { id: 'def', label: 'DEF', roll: 19.0519 }, { id: 'hp_pct', label: 'HP%', roll: 3.888 }, { id: 'atk_pct', label: 'ATK%', roll: 3.888 }, { id: 'def_pct', label: 'DEF%', roll: 4.86 },
  { id: 'spd', label: 'SPD', roll: 2.3 }, { id: 'crit_rate', label: 'CRIT Rate', roll: 2.916 }, { id: 'crit_dmg', label: 'CRIT DMG', roll: 5.832 }, { id: 'effect_hit', label: 'Effect Hit Rate', roll: 3.888 }, { id: 'effect_res', label: 'Effect RES', roll: 3.888 }, { id: 'break_effect', label: 'Break Effect', roll: 5.832 },
], { max: 12, perPiece: 2, pieces: PIECES, fixed: 3 })
const STATS = ['hp_pct', 'atk_pct', 'def_pct', 'hp', 'atk', 'def', 'spd', 'spd_pct', 'crit_rate', 'crit_dmg', 'effect_hit', 'effect_res', 'break_effect', 'healing', 'energy', 'dmg', 'elation', ...ELEMENTS.map((e) => `dmg_${e}`)]

export const honkaiStarRail = statGame({
  slug: 'honkai-star-rail', adapterVersion: '1.0.0', sourceUrl: URL, classSlot: 'character',
  slots: [
    { id: 'character', label: 'Character', kinds: ['character'], group: 'Character', required: true }, { id: 'light-cone', label: 'Light Cone', kinds: ['light-cone'], group: 'Character' },
    { id: 'set-1', label: 'Relic set (2 pieces)', kinds: ['relic-set'], group: 'Relics' }, { id: 'set-2', label: 'Relic set (other 2 pieces)', kinds: ['relic-set'], group: 'Relics' }, { id: 'planar', label: 'Planar ornament set', kinds: ['planar-set'], group: 'Relics' },
    { id: 'body', label: 'Body main stat', kinds: ['body'], group: 'Main stats' }, { id: 'feet', label: 'Feet main stat', kinds: ['feet'], group: 'Main stats' }, { id: 'sphere', label: 'Planar Sphere main stat', kinds: ['sphere'], group: 'Main stats' }, { id: 'rope', label: 'Link Rope main stat', kinds: ['rope'], group: 'Main stats' },
  ],
  kinds: { character: 'Characters', 'light-cone': 'Light Cones', 'relic-set': 'Relic sets', 'planar-set': 'Planar ornaments', body: 'Body main stats', feet: 'Feet main stats', sphere: 'Sphere main stats', rope: 'Rope main stats' },
  inputs: [{ id: 'scaling', label: 'Damage scales with', group: 'conditions', type: 'select', default: 'atk', options: [{ value: 'atk', label: 'ATK' }, { value: 'hp', label: 'HP' }, { value: 'def', label: 'DEF' }] }, ...rolls.inputs],
  stats: [
    { id: 'atk', label: 'ATK', group: 'offence', digits: 0 }, { id: 'crit_rate', label: 'CRIT Rate (%)', group: 'offence' }, { id: 'crit_dmg', label: 'CRIT DMG (%)', group: 'offence' }, { id: 'dmg', label: 'DMG boost (%)', group: 'offence' }, { id: 'break_effect', label: 'Break Effect (%)', group: 'offence' }, { id: 'effect_hit', label: 'Effect Hit Rate (%)', group: 'offence' }, { id: 'elation', label: 'Elation (%)', group: 'offence' },
    { id: 'hp', label: 'HP', group: 'defence', digits: 0 }, { id: 'def', label: 'DEF', group: 'defence', digits: 0 }, { id: 'effect_res', label: 'Effect RES (%)', group: 'defence' },
    { id: 'spd', label: 'SPD', group: 'utility' }, { id: 'healing', label: 'Outgoing Healing (%)', group: 'utility' }, { id: 'energy', label: 'Energy Regeneration (%)', group: 'utility' },
  ],
  metrics: [
    { id: 'average', label: 'Average damage of a 100% hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'average' },
    { id: 'average_speed', label: 'Average damage of a 100% hit, times SPD ÷ 100', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'average' },
    { id: 'heal', label: 'Healing from 100% of the stat', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'heal' },
    { id: 'ehp', label: 'Effective HP', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'ehp' },
  ],
  formulas: [
    { id: 'average', name: 'Average damage of a 100% hit', expression: 'Damage = Stat × (1 + DMG%) × (1 + min(1, CRIT Rate) × CRIT DMG)', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'Stat', meaning: 'ATK, HP or DEF, as chosen' }, { symbol: 'DMG%', meaning: 'General boost + boost of the character’s element' }], notes: 'Before enemy defence and resistance, which do not change the order of builds here.' },
    { id: 'heal', name: 'Healing', expression: 'Healing = Stat × (1 + Outgoing Healing)', provenance: 'community', sourceUrl: URL, variables: [] },
    { id: 'ehp', name: 'Effective HP', expression: 'EHP = HP × (1000 + DEF) ÷ 1000', provenance: 'community', sourceUrl: URL, variables: [], notes: 'Against a level 80 enemy: DEF ÷ (DEF + 200 + 10 × level).' },
  ],
  statLabels: { base_hp: 'Base HP', base_atk: 'Base ATK', base_def: 'Base DEF', base_spd: 'Base SPD', hp_pct: 'HP (%)', atk_pct: 'ATK (%)', def_pct: 'DEF (%)', spd_pct: 'SPD (%)', ...Object.fromEntries(ELEMENTS.map((e) => [`dmg_${e}`, `${e[0]!.toUpperCase()}${e.slice(1)} DMG (%)`])) },
  categories: ['Destruction', 'The Hunt', 'Erudition', 'Harmony', 'Nihility', 'Preservation', 'Abundance', 'Remembrance', 'Elation'].map((l) => ({ id: l.toLowerCase().replace(/ /g, '-'), label: l })),
  limitations: ['Skill multipliers are not in the source: damage is that of a hit worth 100% of the chosen stat.', 'Only set effects and light cone stats that are always active are counted. Effects with a condition are text.', 'Relics are 5-star at level 15 with average substat rolls. Real rolls vary.', 'Light Cones are at superimposition 1. Eidolons, teammates and enemies are left out.'],
  fits: (ctx, slot, item) => slot.id !== 'light-cone' || !ctx.equipped.character || ctx.equipped.character.data!.path === item.data!.path,
  refusal: (ctx, _, item) => `${item.name} works only for ${String(item.data!.path)} characters. ${ctx.equipped.character!.name} is ${String(ctx.equipped.character!.data!.path)}.`,
  base: (ctx) => { const add = rolls.add(ctx), aux = ctx.aux as { head_hp?: number; hands_atk?: number }; return { ...add, hp: add.hp! + (aux.head_hp ?? 0), atk: add.atk! + (aux.hands_atk ?? 0) } },
  read(item: GameItem, ctx: CalcContext, slot: string): Totals {
    if (item.kind === 'planar-set') return item.data!.two as Totals
    if (item.kind !== 'relic-set') return item.stats
    // The same set in both slots is four pieces: the second slot adds only the four-piece effect.
    return (slot === 'set-2' && ctx.equipped['set-1']?.id === item.id ? item.data!.four : item.data!.two) as Totals
  },
  rules: rolls.rules, allocation: rolls.allocation,
  derive(t, ctx, steps) {
    const n = (k: string) => t[k] ?? 0, c = ctx.equipped.character, v = Object.fromEntries(STATS.map((k) => [k, n(k)]))
    const full = (k: string) => n(`base_${k}`) * (1 + v[`${k}_pct`]! / 100) + v[k]!, atk = full('atk'), hp = full('hp'), def = full('def'), spd = full('spd')
    const dmg = v.dmg! + (c ? n(`dmg_${String(c.data!.element)}`) : 0), chance = Math.min(100, v.crit_rate!), stat = { atk, hp, def }[String(ctx.config.inputs.scaling)] ?? atk
    const average = c ? stat * (1 + dmg / 100) * (1 + (chance / 100) * (v.crit_dmg! / 100)) : null
    steps.push({ label: 'Stat that damage scales with', value: stat }, { label: 'Damage boost', value: 1 + dmg / 100, format: 'multiplier' }, { label: 'Average critical multiplier', value: 1 + (chance * v.crit_dmg!) / 10_000, format: 'multiplier' })
    return { atk, hp, def, spd, dmg, average, average_speed: average == null ? null : (average * spd) / 100, heal: c ? stat * (1 + v.healing! / 100) : null, ehp: (hp * (1000 + def)) / 1000 }
  },
})

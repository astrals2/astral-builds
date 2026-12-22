import type { MetricDef } from '@/core/types'
import { numbered, statGame } from './shared/stat-game'

const URL = 'https://github.com/pvpoke/pvpoke-unite', STATS = ['hp', 'atk', 'def', 'sp_atk', 'sp_def', 'speed']
const metric = (id: string, label: string, group: MetricDef['group'], formula: string, digits = 0): MetricDef => ({ id, label, format: 'number', group, higherIsBetter: true, provenance: 'calculated', digits, objective: true, formula })

export const pokemonUnite = statGame({
  slug: 'pokemon-unite', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [{ id: 'pokemon', label: 'Pokémon', kinds: ['pokemon'], group: 'Pokémon', required: true }, { id: 'move-1', label: 'First move', kinds: ['first-move'], group: 'Moves' }, { id: 'move-2', label: 'Second move', kinds: ['second-move'], group: 'Moves' }, ...numbered('held', 'Held item', 3, ['held-item'], 'Items'), { id: 'battle', label: 'Battle item', kinds: ['battle-item'], group: 'Items' }],
  kinds: { pokemon: 'Pokémon', 'first-move': 'First moves', 'second-move': 'Second moves', 'held-item': 'Held items', 'battle-item': 'Battle items' }, classSlot: 'pokemon',
  categories: ['Attacker', 'All-Rounder', 'Defender', 'Speedster', 'Supporter'].map((c) => ({ id: c.toLowerCase(), label: c })),
  limitations: ['The numbers are from October 2021. Pokémon and items added later are missing, and many values have changed since.', 'The source has no damage numbers for moves, so moves are compared only by cooldown and type.', 'Effects described only in words, such as extra damage on hit or shields, are shown but not counted.', 'Held items are at level 30. Emblems and the special bonuses of the battle map are left out.'],
  inputs: [{ id: 'level', label: 'Level', group: 'attributes', type: 'number', min: 1, max: 15, step: 1, default: 15 }, { id: 'goals', label: 'Goals scored', group: 'conditions', type: 'number', min: 0, max: 6, step: 1, default: 0, help: 'Attack Weight, Sp Atk Specs and Aeos Cookie grow with each goal, up to 6.' }],
  statLabels: { hp: 'HP', atk: 'Attack', def: 'Defense', sp_atk: 'Sp. Atk', sp_def: 'Sp. Def', speed: 'Movement speed', cooldown: 'Cooldown (s)', level: 'Learned at level', critical_hit_rate: 'Critical-hit rate (%)', critical_hit_damage: 'Critical-hit damage (%)', move_cooldown: 'Move cooldown (%)', basic_attack_speed: 'Basic attack speed (%)', unite_move_charge_rate: 'Unite Move charge rate (%)', hp_recovery: 'HP recovery' },
  stats: [],
  metrics: [metric('main_attack', 'Attack or Sp. Atk, whichever this Pokémon uses', 'offence', 'stat'), metric('hp', 'HP', 'defence', 'stat'), metric('defences', 'Defense + Sp. Def', 'defence', 'stat'), metric('atk', 'Attack', 'offence', 'stat'), metric('sp_atk', 'Sp. Atk', 'offence', 'stat'), metric('def', 'Defense', 'defence', 'stat'), metric('sp_def', 'Sp. Def', 'defence', 'stat'), metric('speed', 'Movement speed', 'utility', 'stat'),
    metric('moves_per_minute', 'Uses of both moves per minute', 'offence', 'uses', 1), metric('care_moves', 'Moves that heal or strengthen', 'utility', 'total'), metric('critical_hit_rate', 'Critical-hit rate from items (%)', 'offence', 'total', 1), metric('basic_attack_speed', 'Basic attack speed from items (%)', 'offence', 'total', 1), metric('unite_move_charge_rate', 'Unite Move charge rate from items (%)', 'utility', 'total', 1)],
  formulas: [
    { id: 'stat', name: 'Stats', expression: '(level value + Σ items + goals × Σ items per goal) × (1 + Σ percent)', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'level value', meaning: 'The value of the Pokémon at the chosen level' }] },
    { id: 'uses', name: 'Uses per minute', expression: 'Σ moves 60 ÷ (cooldown × (1 + move cooldown))', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'move cooldown', meaning: 'Negative on items that shorten it' }] },
  ],
  read: () => ({}),
  derive(_t, ctx): Record<string, number | null> {
    const p = ctx.equipped.pokemon, held = [1, 2, 3].flatMap((n) => { const i = ctx.equipped[`held-${n}`]; return i ? [i.data as unknown as Record<'flat' | 'perGoal' | 'percent', Record<string, number>>] : [] }), sum = (k: 'flat' | 'perGoal' | 'percent', s: string) => held.reduce((n, h) => n + (h[k][s] ?? 0), 0)
    const row = (p?.data?.levels as number[][] | undefined)?.[Number(ctx.config.inputs.level) - 1], stat = Object.fromEntries(STATS.map((s, i) => [s, ((row?.[i] ?? 0) + sum('flat', s) + Number(ctx.config.inputs.goals) * sum('perGoal', s)) * (1 + sum('percent', s) / 100)])), moves = ['move-1', 'move-2'].map((s) => ctx.equipped[s]?.data)
    return { ...stat, main_attack: p ? stat[p.data!.style === 'special' ? 'sp_atk' : 'atk']! : null, defences: stat.def! + stat.sp_def!, moves_per_minute: moves.reduce((n, m) => n + (m?.cooldown ? 60 / (Number(m.cooldown) * (1 + sum('flat', 'move_cooldown') / 100)) : 0), 0), care_moves: moves.filter((m) => m?.category === 'recovery' || m?.category === 'buff').length, critical_hit_rate: sum('flat', 'critical_hit_rate'), basic_attack_speed: sum('flat', 'basic_attack_speed'), unite_move_charge_rate: sum('flat', 'unite_move_charge_rate') }
  },
})

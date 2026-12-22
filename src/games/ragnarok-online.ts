import type { MetricDef } from '@/core/types'
import { statGame, type StatDef } from './shared/stat-game'

const URL = 'https://github.com/rathena/rathena'
const PLACES: [string, string, string][] = [['weapon', 'Weapon', 'Hands'], ['shield', 'Shield', 'Hands'], ['head-top', 'Upper headgear', 'Head'], ['head-mid', 'Middle headgear', 'Head'], ['head-low', 'Lower headgear', 'Head'], ['armor', 'Armor', 'Body'], ['garment', 'Garment', 'Body'], ['shoes', 'Shoes', 'Body']]
const stat = (id: string, label: string, group: StatDef['group']): StatDef => ({ id, label, group, digits: 0 })
const metric = (id: string, label: string): MetricDef => ({ id, label, format: 'number', group: 'offence', higherIsBetter: true, provenance: 'estimated', digits: 0, objective: true, formula: id })
const level = (i: { data?: Record<string, unknown> }) => Number(i.data?.level ?? 1)

export const ragnarokOnline = statGame({
  slug: 'ragnarok-online', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [{ id: 'class', label: 'Job', kinds: ['character'], group: 'Character', required: true }, ...PLACES.map(([id, label, group]) => ({ id, label, kinds: [id], group })), { id: 'accessory-1', label: 'Accessory 1', kinds: ['accessory'], group: 'Accessories' }, { id: 'accessory-2', label: 'Accessory 2', kinds: ['accessory'], group: 'Accessories' }],
  kinds: { character: 'Jobs', ...Object.fromEntries(PLACES.map(([id, label]) => [id, label])), accessory: 'Accessories' },
  categories: [{ id: 'damage', label: 'Damage' }, { id: 'survival', label: 'Survival' }],
  limitations: ['Cards, refining, enchantments, combo bonuses and skills are left out.', 'Only bonuses that always apply are counted. Bonuses that depend on refine level, job, level or chance are not.', 'Attack and magic attack are totals from equipment, not the damage formula of the game.', 'The data is from the rAthena renewal database, an emulator. Official servers can differ.'],
  inputs: [{ id: 'level', label: 'Base level', group: 'attributes', type: 'number', min: 1, max: 99, step: 1, default: 99, help: 'Items above this level are not allowed.' }],
  stats: [stat('attack', 'Attack', 'offence'), stat('matk', 'Magic attack', 'offence'), stat('defense', 'Defense', 'defence'), stat('mdef', 'Magic defense', 'defence'), stat('max_hp', 'Max HP', 'defence'), stat('max_hp_pct', 'Max HP (%)', 'defence'), stat('max_sp', 'Max SP', 'utility'), stat('max_sp_pct', 'Max SP (%)', 'utility'), stat('str', 'STR', 'offence'), stat('agi', 'AGI', 'offence'), stat('vit', 'VIT', 'defence'), stat('int', 'INT', 'offence'), stat('dex', 'DEX', 'offence'), stat('luk', 'LUK', 'utility'), stat('attack_pct', 'Attack (%)', 'offence'), stat('matk_pct', 'Magic attack (%)', 'offence'), stat('melee_pct', 'Melee damage (%)', 'offence'), stat('ranged_pct', 'Ranged damage (%)', 'offence'), stat('attack_speed_pct', 'Attack speed (%)', 'offence'), stat('critical', 'Critical', 'offence'), stat('hit', 'Hit', 'offence'), stat('flee', 'Flee', 'defence'), { ...stat('cast_time_pct', 'Variable cast time (%)', 'utility'), lowerIsBetter: true }],
  metrics: [metric('physical', 'Equipment attack with percentage bonuses'), metric('magic', 'Equipment magic attack with percentage bonuses')],
  formulas: [{ id: 'physical', name: 'Equipment attack', expression: 'Attack × (1 + attack %)', provenance: 'estimated', sourceUrl: URL, variables: [] }, { id: 'magic', name: 'Equipment magic attack', expression: 'Magic attack × (1 + magic attack %)', provenance: 'estimated', sourceUrl: URL, variables: [] }],
  derive: (t) => ({ physical: t.attack! * (1 + t.attack_pct! / 100), magic: t.matk! * (1 + t.matk_pct! / 100) }),
  fits(ctx, slot, item) {
    if (level(item) > Number(ctx.config.inputs.level)) return false
    if (slot.id === 'shield' && ctx.equipped.weapon?.data?.twoHanded) return false
    // A headgear that covers several places leaves the others empty.
    const places = ['head-top', 'head-mid', 'head-low'], covers = (item.data?.covers as string[] | undefined) ?? [slot.id]
    return !places.includes(slot.id) || places.every((p) => p === slot.id || (!covers.includes(p) && !((ctx.equipped[p]?.data?.covers as string[] | undefined) ?? []).includes(slot.id)))
  },
  refusal: (ctx, slot, item) => (level(item) > Number(ctx.config.inputs.level) ? `${item.name} needs level ${level(item)}.` : slot.id === 'shield' ? 'A two-handed weapon leaves no hand for a shield.' : `${item.name} covers a headgear place that is already used.`),
})

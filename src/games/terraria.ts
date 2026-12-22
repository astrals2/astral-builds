import { numbered, statGame, type StatDef } from './shared/stat-game'

const URL = 'https://terraria.wiki.gg/'
const stat = (id: string, label: string, group: StatDef['group']): StatDef => ({ id, label, group, digits: 0 })
const rarity = (i: { data?: Record<string, unknown> }) => Number(i.data?.rarity ?? 0)

export const terraria = statGame({
  slug: 'terraria', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [{ id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Weapon' }, { id: 'helmet', label: 'Helmet', kinds: ['helmet'], group: 'Armor' }, { id: 'chestplate', label: 'Chestplate', kinds: ['chestplate'], group: 'Armor' }, { id: 'leggings', label: 'Leggings', kinds: ['leggings'], group: 'Armor' }, ...numbered('accessory', 'Accessory', 5, ['accessory'], 'Accessories')],
  kinds: { weapon: 'Weapons', helmet: 'Helmets', chestplate: 'Chestplates', leggings: 'Leggings', accessory: 'Accessories' },
  categories: [{ id: 'damage', label: 'Damage' }, { id: 'survival', label: 'Survival' }, { id: 'mobility', label: 'Mobility' }],
  limitations: ['The data was collected in early 2022. Items and changes from later updates are missing.', 'Armor set bonuses, prefixes, ammunition, buffs and conditional effects are left out.', 'Damage per second ignores enemy defense, projectiles and mana. Bonuses to one damage class are applied to any weapon.', 'Rarity stands in for game progress. It is a rough guide, not the real unlock order.'],
  inputs: [{ id: 'rarity', label: 'Highest rarity', group: 'attributes', type: 'number', min: 0, max: 11, step: 1, default: 11, help: 'Items of a higher rarity are not allowed. About 3 is the end of pre-Hardmode.' }],
  stats: [stat('damage', 'Weapon damage', 'offence'), stat('use_time', 'Use time', 'offence'), stat('crit', 'Critical chance (%)', 'offence'), stat('damage_pct', 'Damage (%)', 'offence'), stat('class_damage_pct', 'Class damage (%)', 'offence'), stat('attack_speed', 'Attack speed (%)', 'offence'), stat('defense', 'Defense', 'defence'), stat('life', 'Maximum life', 'defence'), stat('mana', 'Maximum mana', 'utility'), stat('movement', 'Movement speed (%)', 'utility')],
  metrics: [{ id: 'dps', label: 'Damage per second', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'estimated', digits: 1, objective: true, formula: 'dps' }],
  formulas: [{ id: 'dps', name: 'Damage per second', expression: 'damage × (1 + damage bonuses) × 60 ÷ use time × (1 + attack speed) × (1 + critical chance)', provenance: 'estimated', sourceUrl: URL, variables: [] }],
  derive: (t) => ({ dps: t.use_time ? t.damage! * (1 + (t.damage_pct! + t.class_damage_pct!) / 100) * (60 / t.use_time) * (1 + t.attack_speed! / 100) * (1 + Math.min(100, t.crit!) / 100) : 0 }),
  fits: (ctx, _slot, item) => rarity(item) <= Number(ctx.config.inputs.rarity),
  refusal: (_ctx, _slot, item) => `${item.name} has rarity ${rarity(item)}.`,
})

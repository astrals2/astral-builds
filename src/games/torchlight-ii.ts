import type { MetricDef } from '@/core/types'
import { statGame, type StatDef } from './shared/stat-game'

const URL = 'https://github.com/Faust404/Torchlight-2-Database'
const ARMOUR: [string, string][] = [['helmet', 'Helmet'], ['shoulders', 'Shoulders'], ['chest', 'Chest'], ['gloves', 'Gloves'], ['belt', 'Belt'], ['legs', 'Leggings'], ['boots', 'Boots']]
const stat = (id: string, label: string, group: StatDef['group']): StatDef => ({ id, label, group, digits: 0 })
const dps: MetricDef = { id: 'dps', label: 'Weapon damage per second', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'estimated', digits: 1, objective: true, formula: 'dps' }
const level = (i: { data?: Record<string, unknown> } | undefined) => Number(i?.data?.level ?? 0)

export const torchlight2 = statGame({
  slug: 'torchlight-ii', adapterVersion: '1.0.0', sourceUrl: URL, sets: 'each',
  slots: [{ id: 'class', label: 'Class', kinds: ['character'], group: 'Character', required: true }, { id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Weapons' }, { id: 'shield', label: 'Shield', kinds: ['shield'], group: 'Weapons' },
    ...ARMOUR.map(([id, label]) => ({ id, label, kinds: [id], group: 'Armour' })), { id: 'necklace', label: 'Necklace', kinds: ['necklace'], group: 'Jewellery' }, { id: 'ring-1', label: 'Ring 1', kinds: ['ring'], group: 'Jewellery' }, { id: 'ring-2', label: 'Ring 2', kinds: ['ring'], group: 'Jewellery' }],
  kinds: { character: 'Classes', weapon: 'Weapons', shield: 'Shields', ...Object.fromEntries(ARMOUR), necklace: 'Necklaces', ring: 'Rings' },
  categories: [{ id: 'damage', label: 'Damage' }, { id: 'survival', label: 'Survival' }, { id: 'farming', label: 'Farming' }],
  limitations: ['Skills, skill points, pets, gems and enchantments are left out.', 'Only effect lines with a plain number count. Chance effects and conditional effects are shown and not counted.', 'Damage per second is the weapon alone with item bonuses. Attribute scaling and enemy armour are not included.', 'Items are limited by required level. The game also lets attributes stand in for the level, which is not modelled.', 'Armour of all five damage types is added together.', 'Dual wielding is not modelled.'],
  inputs: [{ id: 'level', label: 'Level', group: 'attributes', type: 'number', min: 1, max: 100, step: 1, default: 100, help: 'Items above this required level are not allowed.' }],
  stats: [stat('armor', 'Armour', 'defence'), stat('health', 'Health', 'defence'), stat('mana', 'Mana', 'utility'), stat('block', 'Block chance (%)', 'defence'), stat('strength', 'Strength', 'offence'), stat('dexterity', 'Dexterity', 'offence'), stat('focus', 'Focus', 'offence'), stat('vitality', 'Vitality', 'defence'), stat('damage_pct', 'All damage (%)', 'offence'), stat('melee_pct', 'Melee weapon damage (%)', 'offence'), stat('ranged_pct', 'Ranged weapon damage (%)', 'offence'), stat('attack_speed', 'Attack speed (%)', 'offence'), stat('cast_speed', 'Cast speed (%)', 'offence'), stat('crit_chance', 'Critical hit chance (%)', 'offence'), stat('crit_damage', 'Critical damage bonus (%)', 'offence'), stat('magic_find', 'Magic find (%)', 'utility'), stat('gold_find', 'Gold find (%)', 'utility'), stat('movement', 'Movement speed (%)', 'utility')],
  statLabels: { weapon_dps: 'Weapon damage per second' },
  metrics: [dps],
  formulas: [{ id: 'dps', name: 'Weapon damage per second', expression: 'Mean damage ÷ attack time × (1 + damage bonus) × (1 + attack speed) × (1 + critical chance × critical bonus)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'critical bonus', meaning: '50% plus the bonuses of the items' }] }],
  read: (item) => item.stats,
  derive(t, ctx) {
    const weapon = ctx.equipped.weapon
    if (!weapon) return { dps: 0 }
    const ranged = ['Pistol', 'Bow', 'Crossbows', 'Shotgonne', 'Cannon', 'Wand', 'Staff'].includes(weapon.type ?? '')
    return { dps: (weapon.stats.weapon_dps ?? 0) * (1 + (t.damage_pct! + (ranged ? t.ranged_pct! : t.melee_pct!)) / 100) * (1 + t.attack_speed! / 100) * (1 + Math.min(100, t.crit_chance!) / 100 * (0.5 + t.crit_damage! / 100)) }
  },
  fits(ctx, slot, item) {
    if (level(item) > Number(ctx.config.inputs.level)) return false
    return !(slot.id === 'shield' && ctx.equipped.weapon?.data?.twoHanded)
  },
  refusal: (ctx, slot, item) => (level(item) > Number(ctx.config.inputs.level) ? `${item.name} needs level ${level(item)}.` : 'A two-handed weapon leaves no hand for a shield.'),
})

import type { CalcContext, GameItem, SlotDef } from '@/core/types'
import { statGame, type Totals } from './shared/stat-game'

const URL = 'https://github.com/wowsims/classic'
const GEAR: [string, string, string][] = [['head', 'Head', 'head'], ['neck', 'Neck', 'neck'], ['shoulder', 'Shoulder', 'shoulder'], ['back', 'Back', 'back'], ['chest', 'Chest', 'chest'], ['wrist', 'Wrist', 'wrist'], ['hands', 'Hands', 'hands'], ['waist', 'Waist', 'waist'], ['legs', 'Legs', 'legs'], ['feet', 'Feet', 'feet'], ['finger-1', 'Finger 1', 'finger'], ['finger-2', 'Finger 2', 'finger'], ['trinket-1', 'Trinket 1', 'trinket'], ['trinket-2', 'Trinket 2', 'trinket'], ['main-hand', 'Main hand', 'weapon'], ['off-hand', 'Off hand', 'weapon'], ['ranged', 'Ranged or relic', 'ranged']]
const ENCHANTED = ['head', 'shoulder', 'back', 'chest', 'wrist', 'hands', 'legs', 'feet', 'main-hand', 'off-hand']
/** Weapon type and hand numbers of the database. */
const OFF_ITEM = 5, SHIELD = 7, STAFF = 8, MAIN = 1, OFF = 3, TWO = 4
/** Against an enemy three levels higher, with base weapon skill. */
export const CAPS = { melee_hit: 9, spell_hit: 16 }
interface Spec { cls: number; weights: Totals; armor: number; dual: boolean; ranged: number[]; weapons: Record<string, number> }
const specOf = (ctx: CalcContext) => ctx.equipped.spec?.data as unknown as Spec | undefined, num = (i: GameItem | undefined, k: string) => Number(i?.data?.[k] ?? 0)
function problem(ctx: CalcContext, slot: SlotDef, i: GameItem): string | null {
  const s = specOf(ctx), who = ctx.equipped.spec?.name, phase = Number(ctx.config.inputs.phase), side = i.data?.faction, cls = i.data?.cls as number[] | undefined
  if (slot.id === 'spec') return null
  if (num(i, 'phase') > phase) return `${i.name} arrives in phase ${num(i, 'phase')}.`
  if (side && side !== ctx.config.inputs.faction) return `${i.name} is only for the ${side === 'horde' ? 'Horde' : 'Alliance'}.`
  if (s && cls && !cls.includes(s.cls)) return `${who} cannot use ${i.name}.`
  if (i.kind === 'enchant') {
    const host = ctx.equipped[slot.id.slice(8)], form = num(i, 'form')
    if (!host || !(i.data!.slots as string[]).includes(host.kind)) return `${i.name} does not go on this item.`
    if (host.kind === 'weapon' && (form === 2) !== (num(host, 'weapon') === SHIELD)) return `${i.name} does not go on ${host.name}.`
    if (num(host, 'weapon') === OFF_ITEM || (form === 1 && num(host, 'hand') !== TWO) || (form === 4 && num(host, 'weapon') !== STAFF)) return `${i.name} does not go on ${host.name}.`
    return null
  }
  if (s && num(i, 'armor') > s.armor && !(slot.id === 'back')) return `${who} cannot wear ${i.type?.toLowerCase()}.`
  if (s && i.kind === 'ranged' && !s.ranged.includes(num(i, 'ranged'))) return `${who} cannot use ${i.name}.`
  if (i.kind === 'weapon') {
    const hand = num(i, 'hand'), type = num(i, 'weapon')
    if (s && (s.weapons[type] ?? 0) < (hand === TWO ? 2 : 1)) return `${who} cannot use ${i.name}.`
    if (slot.id === 'main-hand') return hand === OFF || type === SHIELD || type === OFF_ITEM ? `${i.name} goes in the off hand.` : null
    if (hand === MAIN || hand === TWO) return `${i.name} goes in the main hand.`
    if (num(ctx.equipped['main-hand'], 'hand') === TWO) return `${ctx.equipped['main-hand']!.name} uses both hands.`
    if (s && !s.dual && type !== SHIELD && type !== OFF_ITEM) return `${who} cannot hold two weapons.`
  }
  return null
}
const stat = (id: string, label: string, group: 'offence' | 'defence' | 'utility') => ({ id, label, group, digits: 0 })
const dps = (id: string, label: string) => ({ id, label, format: 'number' as const, group: 'offence' as const, higherIsBetter: true, provenance: 'calculated' as const, digits: 1, objective: true, formula: 'total' })

export const worldOfWarcraftClassic = statGame({
  slug: 'world-of-warcraft-classic', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [{ id: 'spec', label: 'Specialization', kinds: ['spec'], group: 'Character', required: true }, ...GEAR.map(([id, label, kind]) => ({ id, label, kinds: [kind], group: 'Equipment' })), ...ENCHANTED.map((id) => ({ id: `enchant-${id}`, label: `${GEAR.find((g) => g[0] === id)![1]} enchant`, kinds: ['enchant'], group: 'Enchants' }))],
  kinds: { spec: 'Specializations', head: 'Head', neck: 'Neck', shoulder: 'Shoulder', back: 'Back', chest: 'Chest', wrist: 'Wrist', hands: 'Hands', waist: 'Waist', legs: 'Legs', feet: 'Feet', finger: 'Rings', trinket: 'Trinkets', weapon: 'Weapons and off-hand', ranged: 'Ranged and relics', enchant: 'Enchants' },
  classSlot: 'spec',
  inputs: [{ id: 'phase', label: 'Content phase', group: 'conditions', type: 'number', default: 6, min: 1, max: 6 }, { id: 'faction', label: 'Faction', group: 'conditions', type: 'select', default: 'alliance', options: [{ value: 'alliance', label: 'Alliance' }, { value: 'horde', label: 'Horde' }] }],
  stats: [
    ...([['strength', 'Strength'], ['agility', 'Agility'], ['intellect', 'Intellect'], ['spirit', 'Spirit'], ['attack_power', 'Attack power'], ['ranged_attack_power', 'Ranged attack power'], ['feral_attack_power', 'Feral attack power'], ['melee_hit', 'Hit (%)'], ['melee_crit', 'Critical strike (%)'], ['spell_power', 'Spell damage and healing'], ['spell_damage', 'Spell damage'], ['healing_power', 'Healing'], ['arcane_power', 'Arcane damage'], ['fire_power', 'Fire damage'], ['frost_power', 'Frost damage'], ['holy_power', 'Holy damage'], ['nature_power', 'Nature damage'], ['shadow_power', 'Shadow damage'], ['spell_hit', 'Spell hit (%)'], ['spell_crit', 'Spell critical strike (%)']] as const).map(([i, l]) => stat(i, l, 'offence')),
    ...([['stamina', 'Stamina'], ['armor', 'Armour'], ['bonus_armor', 'Bonus armour'], ['defense', 'Defense skill'], ['dodge', 'Dodge (%)'], ['parry', 'Parry (%)'], ['block', 'Block (%)'], ['block_value', 'Block value'], ['health', 'Health'], ['res_fire', 'Fire resistance'], ['res_frost', 'Frost resistance'], ['res_nature', 'Nature resistance'], ['res_shadow', 'Shadow resistance'], ['res_arcane', 'Arcane resistance']] as const).map(([i, l]) => stat(i, l, 'defence')), stat('mp5', 'Mana every 5 seconds', 'utility'), stat('mana', 'Mana', 'utility'),
  ],
  metrics: [{ id: 'score', label: 'Weighted score of the equipment', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', digits: 0, objective: true, formula: 'score' }, dps('main_hand_dps', 'Main hand damage per second'), dps('off_hand_dps', 'Off hand damage per second'), dps('ranged_dps', 'Ranged damage per second')],
  formulas: [{ id: 'score', name: 'Weighted score', expression: 'Σ stat × weight, with hit counted up to 9% and spell hit up to 16%', provenance: 'community', sourceUrl: URL, variables: [{ symbol: 'weight', meaning: 'Default stat weight of the WoWSims simulator of the specialization. For healers, healing counts like spell power. Weights for resistances are left out' }, { symbol: '9% and 16%', meaning: 'Chance to miss an enemy three levels higher, from the simulator, with base weapon skill' }] }],
  statLabels: { dps: 'Damage per second', spell_haste: 'Spell haste (%)', melee_haste: 'Attack speed (%)', spell_penetration: 'Spell penetration', expertise: 'Expertise', armor_penetration: 'Armour penetration', energy: 'Energy', rage: 'Rage', resilience: 'Resilience' },
  categories: [{ id: 'damage', label: 'Damage' }, { id: 'tank', label: 'Tank' }, { id: 'healing', label: 'Healing' }],
  limitations: ['The score adds stats with fixed weights. It is not damage per second: a full simulation gives different results as equipment changes.', 'Set bonuses, effects that start by chance or on use, and weapon skill are not counted. Many trinkets and weapons are good because of them.', 'Talents, races, consumables and raid buffs are not included.', 'Only items of rare quality or better are listed, and random suffixes are not included.'],
  read(item, _ctx, slot) { const { dps: d, ...rest } = item.stats; return d ? { ...rest, [slot === 'main-hand' ? 'main_hand_dps' : slot === 'off-hand' ? 'off_hand_dps' : 'ranged_dps']: d } : rest },
  fits: (ctx, slot, item) => problem(ctx, slot, item) === null, refusal: problem,
  derive(t, ctx) {
    const s = specOf(ctx), w = s?.weights ?? {}, healing = ctx.equipped.spec && HEALERS.includes(ctx.equipped.spec.id) ? (w.spell_power ?? 0) * (t.healing_power ?? 0) : 0
    const at = (k: string) => Math.min(t[k] ?? 0, CAPS[k as keyof typeof CAPS] ?? Infinity)
    return { score: s ? healing + Object.entries(w).reduce((n, [k, v]) => n + v * at(k), 0) : null, main_hand_dps: t.main_hand_dps ?? 0, off_hand_dps: t.off_hand_dps ?? 0, ranged_dps: t.ranged_dps ?? 0 }
  },
})
export const HEALERS = ['spec-restoration-druid', 'spec-holy-paladin', 'spec-healing-priest', 'spec-restoration-shaman']

import type { CalcContext, MetricDef } from '@/core/types'
import { numbered, statGame, type Totals } from './shared/stat-game'

const URL = 'https://github.com/doublecarlos/carlos-carlos-nw-builder', WARE = 'Equipment', ENCHANT = 'Enchantments', PETS = 'Companions and mount'
/** rating, percentage, percentage when the rating meets its target, how far the target sits above item level, cap. */
const RATINGS: [string, string, number, number, number][] = [
  ['power', 'power_p', 60, 10000, 120], ['acc', 'acc_p', 50, 0, 90], ['ca', 'ca_p', 60, 10000, 120], ['strike', 'strike_p', 50, 0, 90], ['severity', 'sev_p', 60, 10000, 120], ['forte', 'forte_p', 60, 10000, 120],
  ['defense', 'defense_p', 60, 10000, 120], ['awareness', 'awareness_p', 50, 0, 90], ['crit_avoid', 'crit_avoid_p', 50, 0, 90], ['deflect', 'deflect_p', 50, 0, 90], ['deflect_sev', 'deflect_sev_p', 60, 10000, 120], ['out_healing', 'out_healing_p', 60, 10000, 120],
]
const CAP = Object.fromEntries(RATINGS.map(([, p, , , cap]) => [p, cap])), ROLE: Record<string, [health: number, damage: number]> = { dps: [1, 1.2], healer: [1.1, 1.1], tank: [1.2, 1] }
/** The enemy the source tool assumes, as fractions. */
const ENEMY = { ca: 0.9, strike: 0.5, severity: 0.9, defense: 0.5, deflect: 0.5, deflectSeverity: 0.9 }
interface Grant { stats: Totals; min?: number; exact?: number; tag?: string; item?: string; enemies?: [number, number] }
const FLAT = new Set(['il', 'base_damage_flat', 'hit_points'])

/** Every bonus counts once, however many items carry it. */
function bonuses(ctx: CalcContext): Totals {
  const all = ctx.aux.bonuses as Record<string, { grants: Grant[] }> | undefined, times = new Map<string, number>(), out: Totals = {}, worn = Object.values(ctx.equipped), tags = new Set(worn.flatMap((i) => (i?.data?.tags as string[] | undefined) ?? [])), enemies = Number(ctx.config.inputs.enemies ?? 1)
  for (const i of worn) for (const b of (i?.data?.bonuses as string[] | undefined) ?? []) times.set(b, (times.get(b) ?? 0) + 1)
  for (const [id, n] of times) for (const g of all?.[id]?.grants ?? []) {
    if ((g.min && n < g.min) || (g.exact && n !== g.exact) || (g.tag && !tags.has(g.tag)) || (g.item && !worn.some((i) => i?.id === g.item)) || (g.enemies && (enemies < g.enemies[0] || enemies > g.enemies[1]))) continue
    for (const k in g.stats) out[k] = (out[k] ?? 0) + g.stats[k]! * (FLAT.has(k) || RATINGS.some((r) => r[0] === k) || k === 'combined_rating' ? 1 : 100)
  }
  return out
}
const metric = (id: string, label: string, group: MetricDef['group'], formula: string, digits = 1, format: MetricDef['format'] = 'number', objective = true): MetricDef => ({ id, label, format, group, higherIsBetter: true, provenance: 'estimated', digits, objective, formula })
const SHOWN: [string, string, string, MetricDef['group']][] = [['power', 'Power (%)', 'power_p', 'offence'], ['accuracy', 'Accuracy (%)', 'acc_p', 'offence'], ['combat_advantage', 'Combat Advantage (%)', 'ca_p', 'offence'], ['critical_strike', 'Critical Strike (%)', 'strike_p', 'offence'], ['critical_severity', 'Critical Severity (%)', 'sev_p', 'offence'], ['forte', 'Forte (%)', 'forte_p', 'utility'], ['defense', 'Defense (%)', 'defense_p', 'defence'], ['awareness', 'Awareness (%)', 'awareness_p', 'defence'], ['critical_avoidance', 'Critical Avoidance (%)', 'crit_avoid_p', 'defence'], ['deflect', 'Deflect (%)', 'deflect_p', 'defence'], ['deflect_severity', 'Deflect Severity (%)', 'deflect_sev_p', 'defence'], ['outgoing_healing', 'Outgoing Healing (%)', 'out_healing_p', 'offence']]
const slot = (id: string, label: string, group = WARE) => ({ id, label, kinds: [id], group })

export const neverwinter = statGame({
  slug: 'neverwinter', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [
    { id: 'class', label: 'Paragon path', kinds: ['class'], group: 'Character', required: true }, slot('race', 'Race', 'Character'), slot('mainhand', 'Main hand'), slot('offhand', 'Off hand'), slot('head', 'Head'), slot('armor', 'Armor'), slot('arms', 'Arms'), slot('boots', 'Boots'), slot('neck', 'Neck'), ...numbered('ring', 'Ring', 2, ['ring'], WARE), slot('waist', 'Waist'), slot('shirt', 'Shirt'), slot('pants', 'Pants'), ...numbered('artifact', 'Artifact', 4, ['artifact'], 'Artifacts'),
    ...numbered('offence-enchantment', 'Offense enchantment', 4, ['offence-enchantment'], ENCHANT), ...numbered('defence-enchantment', 'Defense enchantment', 4, ['defence-enchantment'], ENCHANT), slot('utility-enchantment', 'Utility enchantment', ENCHANT), slot('combat-offence', 'Combat enchantment: offense', ENCHANT), slot('combat-defence', 'Combat enchantment: defense', ENCHANT), slot('bonus-enchantment', 'Bonus enchantment', ENCHANT),
    ...numbered('companion-gear', 'Companion gear', 3, ['companion-gear'], PETS), { id: 'power-offense', label: 'Companion power: offense', kinds: ['companion-power'], group: PETS }, { id: 'power-defense', label: 'Companion power: defense', kinds: ['companion-power'], group: PETS }, { id: 'power-utility', label: 'Companion power: utility', kinds: ['companion-power'], group: PETS }, ...numbered('power-any', 'Companion power: any', 2, ['companion-power'], PETS), slot('companion-enhancement', 'Companion enhancement', PETS), slot('mount-power', 'Mount equip power', PETS),
  ],
  kinds: { class: 'Paragon paths', race: 'Races', mainhand: 'Main hand', offhand: 'Off hand', head: 'Head', armor: 'Armor', arms: 'Arms', boots: 'Boots', neck: 'Neck', ring: 'Rings', waist: 'Waist', shirt: 'Shirts', pants: 'Pants', artifact: 'Artifacts', 'offence-enchantment': 'Offense enchantments', 'defence-enchantment': 'Defense enchantments', 'utility-enchantment': 'Utility enchantments', 'combat-offence': 'Combat enchantments: offense', 'combat-defence': 'Combat enchantments: defense', 'bonus-enchantment': 'Bonus enchantments', 'companion-gear': 'Companion gear', 'companion-power': 'Companion powers', 'companion-enhancement': 'Companion enhancements', 'mount-power': 'Mount equip powers' },
  categories: [{ id: 'dps', label: 'Damage' }, { id: 'healer', label: 'Healer' }, { id: 'tank', label: 'Tank' }],
  limitations: ['Mount insignia, the companion itself, boons, feats, consumables, ability scores and item modifications are left out. Totals are lower than in game, but gear is still compared on equal terms.', 'Bonuses that need a proc, stacks, a party or an artifact call are listed on the item and not counted.', 'The enemy is the one the source tool assumes: 50% Defense, Deflect and Critical Strike, 90% Deflect Severity, Critical Severity and Combat Advantage.', 'The data holds the gear one author entered. A better item may exist.', 'The source has no Ranger, Rogue or Paladin paragon paths.'],
  statLabels: { il: 'Item level', combined_rating: 'Combined rating', acc: 'Accuracy', ca: 'Combat Advantage', strike: 'Critical Strike', severity: 'Critical Severity', crit_avoid: 'Critical Avoidance', deflect_sev: 'Deflect Severity', hit_points: 'Hit points', out_healing: 'Outgoing Healing', inc_healing: 'Incoming Healing', control_bonus: 'Control Bonus', control_resist: 'Control Resist', base_damage_flat: 'Base damage', power_p: 'Power (%)', acc_p: 'Accuracy (%)', ca_p: 'Combat Advantage (%)', strike_p: 'Critical Strike (%)', sev_p: 'Critical Severity (%)', forte_p: 'Forte (%)', defense_p: 'Defense (%)', awareness_p: 'Awareness (%)', crit_avoid_p: 'Critical Avoidance (%)', deflect_p: 'Deflect (%)', deflect_sev_p: 'Deflect Severity (%)', out_healing_p: 'Outgoing Healing (%)', inc_healing_p: 'Incoming Healing (%)', control_bonus_p: 'Control Bonus (%)', control_resist_p: 'Control Resist (%)', hit_points_p: 'Hit points (%)', hit_points_mult: 'Hit points (%)', outgoing_damage: 'Damage dealt (%)', incoming_damage: 'Damage taken (%)', overall_damage: 'Overall damage (%)', overall_healing: 'Overall healing (%)', ap_gain: 'Action Point gain (%)', recharge: 'Recharge speed (%)', stamina_regen: 'Stamina regeneration (%)', movement: 'Movement speed (%)', mana_regen: 'Mana regeneration (%)', gold: 'Gold gain', glory: 'Glory gain', enemy_incoming_damage: 'Damage the enemy takes (%)' },
  inputs: [{ id: 'enemies', label: 'Enemies', group: 'target', type: 'number', default: 1, min: 1, max: 20 }],
  stats: [],
  metrics: [metric('damage', 'Damage per 100 magnitude', 'offence', 'damage', 0), metric('healing', 'Healing per 100 magnitude', 'offence', 'healing', 0), metric('effective_health', 'Effective health', 'defence', 'ehp', 0), metric('balance', 'Balance of output and effective health', 'utility', 'balance', 0), metric('health', 'Hit points', 'defence', 'health', 0), metric('item_level', 'Item level', 'utility', 'total', 0), ...SHOWN.map(([id, label, , group]) => metric(id, label, group, 'rating'))].map((m) => (m.formula === 'total' ? { ...m, provenance: 'calculated' as const } : m)),
  formulas: [
    { id: 'rating', name: 'Rating to percentage', expression: 'Base − max(0, item level + margin − rating − combined rating) ÷ 1000, plus bonuses', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'Base', meaning: '60% with a margin of 10,000, or 50% with no margin, depending on the rating' }], notes: 'Forte then gives half of itself to one stat of the paragon path and a quarter to two others.' },
    { id: 'damage', name: 'Damage per 100 magnitude', expression: '(Base damage + item level ÷ 10 × role) × (1 + Power) × critical × Combat Advantage ÷ (1 + enemy Defense) × deflect × damage bonuses', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'role', meaning: '1.2 for damage paths, 1.1 for healers, 1 for tanks' }] },
    { id: 'healing', name: 'Healing per 100 magnitude', expression: '(Base damage + item level ÷ 10 × role) × (1 + Power) × (1 + Critical Strike × Critical Severity ÷ 2) × (1 + healing bonuses)', provenance: 'estimated', sourceUrl: URL, variables: [] },
    { id: 'health', name: 'Hit points', expression: '(Item level × 10 + flat) × role × (1 + bonuses)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'role', meaning: '1.2 for tanks, 1.1 for healers, 1 for damage paths' }] },
    { id: 'balance', name: 'Balance', expression: '√(output × effective health)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'output', meaning: 'Healing for healer paths, damage for the others' }] },
    { id: 'ehp', name: 'Effective health', expression: 'Hit points × (1 + Defense) ÷ (enemy critical × enemy Combat Advantage × deflect × damage taken)', provenance: 'estimated', sourceUrl: URL, variables: [] },
  ],
  base: () => ({ il: 5000 }),
  read: (i) => Object.fromEntries(Object.entries(i.stats).filter(([k]) => !['gold', 'glory'].includes(k))),
  fits: (_ctx, s, i) => i.kind !== 'companion-power' || s.id.startsWith('power-any') || ((i.data?.tags as string[] | undefined) ?? []).includes(`companion_power:${s.id.slice(6)}`),
  refusal: (_ctx, _s, i) => `${i.name} does not go in this companion slot.`,
  derive(t, ctx, steps) {
    const extra = bonuses(ctx), sum = (k: string) => (t[k] ?? 0) + (extra[k] ?? 0), path = ctx.equipped.class?.data, il = sum('il'), pct: Totals = {}
    for (const [rating, percent, base, margin] of RATINGS) pct[percent] = base - Math.max(0, il + margin - sum(rating) - sum('combined_rating')) / 1000 + sum(percent)
    const forte = Math.min(pct.forte_p!, CAP.forte_p!), split = (path?.forte as string[] | undefined) ?? []
    split.forEach((k, n) => { if (k in pct) pct[k] = pct[k]! + forte / (n ? 4 : 2) })
    const at = (k: string) => Math.min(pct[k]!, CAP[k]!) / 100, more = (k: string) => 1 + sum(k) / 100, [health, damage] = ROLE[String(path?.role)] ?? ROLE.dps!
    const out: Record<string, number | null> = { item_level: il, ...Object.fromEntries(SHOWN.map(([id, , k]) => [id, at(k) * 100])) }
    if (!path) return { ...out, damage: null, healing: null, effective_health: null, health: null, balance: null }
    const over = (bonus: number, counter = 0) => 1 + Math.max(0, bonus - counter), mean = (x: number, chance: number) => chance * x + 1 - chance, base = sum('base_damage_flat') + (il / 10) * damage, hp = (il * 10 + sum('hit_points')) * health * more('hit_points_p') * more('hit_points_mult')
    steps.push({ label: 'Base damage', value: base }, { label: 'Hit points', value: hp })
    const hit = ((base * (1 + at('power_p')) * mean(over(at('sev_p')), at('strike_p')) * over(at('ca_p')) * mean(1 / (1 + ENEMY.deflectSeverity - at('acc_p')), ENEMY.deflect)) / (1 + ENEMY.defense)) * more('outgoing_damage') * more('enemy_incoming_damage') / (1 - sum('overall_damage') / 100)
    const healing = base * (1 + at('power_p')) * mean(1 + at('sev_p') / 2, at('strike_p')) * (1 + at('out_healing_p') + sum('overall_healing') / 100)
    const effective = hp / ((mean(over(ENEMY.severity, at('crit_avoid_p')), ENEMY.strike) * over(ENEMY.ca, at('awareness_p')) * mean(1 / (1 + at('deflect_sev_p')), at('deflect_p')) * more('incoming_damage')) / (1 + at('defense_p')))
    return { ...out, health: hp, damage: hit, healing, effective_health: effective, balance: Math.sqrt((path.role === 'healer' ? healing : hit) * effective) }
  },
})

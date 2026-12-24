import type { GameItem, MetricDef } from '@/core/types'
import { numbered, statGame } from './shared/stat-game'

const URL = 'https://github.com/damiascus/helldivers-hub-loadout-data', STRATAGEMS = numbered('stratagem', 'Stratagem', 4, ['stratagem'], 'Stratagems')
const ANTI_TANK = /anti-tank|(?<!for use )against (?:light )?vehicle armor|(?:heavily-)?armored (?:targets|enemies)|heavy armor penetrating|largest target|damaging vehicle armor|armor penetration/i
const says = (i: GameItem | undefined, re: RegExp) => !!i?.effects.some((e) => re.test(e))
const metric = (id: string, label: string, group: MetricDef['group'], formula: string, lower = false): MetricDef => ({ id, label, format: 'number', group, higherIsBetter: !lower, provenance: 'calculated', digits: 0, objective: !lower, formula })
const dps = (i?: GameItem) => (!i ? null : i.stats.dps ?? (i.stats.damage != null && (i.stats.fire_rate ?? i.stats.attack_speed) != null ? i.stats.damage * (i.stats.attack_speed ?? i.stats.fire_rate! / 60) : null))

export const helldivers2 = statGame({
  slug: 'helldivers-2', adapterVersion: '2.0.0', sourceUrl: URL,
  slots: [{ id: 'primary', label: 'Primary weapon', kinds: ['primary'], group: 'Weapons' }, { id: 'secondary', label: 'Secondary weapon', kinds: ['secondary'], group: 'Weapons' }, { id: 'grenade', label: 'Throwable', kinds: ['grenade'], group: 'Weapons' }, { id: 'armor', label: 'Armour', kinds: ['armor'], group: 'Equipment' }, ...STRATAGEMS, { id: 'booster', label: 'Booster', kinds: ['booster'], group: 'Stratagems' }],
  kinds: { primary: 'Primary weapons', secondary: 'Secondary weapons', grenade: 'Throwables', armor: 'Armour', stratagem: 'Stratagems', booster: 'Boosters' },
  categories: [{ id: 'theme', label: 'One theme', browse: false }, { id: 'anti-tank', label: 'Against heavy armour' }, { id: 'sidearm', label: 'Sidearm' }, { id: 'role', label: 'Role', browse: false }],
  limitations: ['Damage per second is the damage on the sheet times the fire rate. It leaves out reloads, falloff, weak spots, durable damage and armour.', 'Stratagems have no damage numbers in the source, so they are compared only by what their text says.', 'Armour ratings date from 2025-02-07. Passives added later are listed without a piece, so they have no numbers.', 'You can carry one support weapon and one backpack at a time. Two of a kind show a warning.'],
  statLabels: { damage: 'Damage', capacity: 'Capacity', recoil: 'Recoil', fire_rate: 'Fire rate', dps: 'Damage per second', penetration: 'Armour penetration', outer_radius: 'Outer radius (m)', fuse_time: 'Fuse time (s)', armor_rating: 'Armour rating', speed: 'Speed', stamina_regen: 'Stamina regeneration', attack_speed: 'Attacks per second', cooldown: 'Cooldown (s)' },
  stats: [],
  inputs: [{ id: 'target_health', label: 'Target health', group: 'target', type: 'number', default: 500, min: 1, max: 50000, help: 'Unarmoured health pool to deplete.' }],
  metrics: [metric('primary_dps', 'Primary: damage per second', 'offence', 'dps'), metric('primary_magazine', 'Primary: damage in one magazine', 'offence', 'magazine'), metric('secondary_dps', 'Secondary: damage per second', 'offence', 'dps'), metric('grenade_damage', 'Throwable: damage', 'offence', 'printed'), metric('grenade_radius', 'Throwable: radius (m)', 'utility', 'printed'), metric('anti_tank', 'Items for heavy armour', 'utility', 'mentions'), metric('support_weapons', 'Support weapons', 'utility', 'mentions', true), metric('backpacks', 'Backpacks', 'utility', 'mentions', true), metric('recoil', 'Primary: recoil', 'utility', 'printed', true), metric('primary_shots', 'Primary: shots to deplete the target', 'offence', 'shots', true), metric('secondary_shots', 'Secondary: shots to deplete the target', 'offence', 'shots', true), metric('armor_rating', 'Armour rating', 'defence', 'printed'), metric('speed', 'Speed', 'utility', 'printed'), metric('stamina_regen', 'Stamina regeneration', 'utility', 'printed')],
  formulas: [
    { id: 'dps', name: 'Damage per second', expression: 'Damage × fire rate ÷ 60', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'fire rate', meaning: 'Shots per minute. For melee weapons, attacks per second' }] },
    { id: 'magazine', name: 'Damage in one magazine', expression: 'Damage × capacity', provenance: 'calculated', sourceUrl: URL, variables: [] },
    { id: 'shots', name: 'Shots to deplete', expression: '⌈Health ÷ damage⌉', provenance: 'calculated', sourceUrl: URL, variables: [{ symbol: 'Health', meaning: 'The value you entered' }] },
    { id: 'printed', name: 'Printed value', expression: 'The value on the sheet', provenance: 'calculated', sourceUrl: URL, variables: [] },
    { id: 'mentions', name: 'Items that match', expression: 'Number of equipped items whose traits or text match', provenance: 'calculated', sourceUrl: URL, variables: [] },
  ],
  focus: {
    fire: { label: 'Fire', match: /\b(?:incendiary|incendiaries|napalm|flamethrower|flames|ablaze|igniting|inflammability|resistance to fire)\b/i }, gas: { label: 'Gas', match: /\b(?:caustic|gas)\b/i }, stun: { label: 'Stun and slow', match: /\bstun|\bslows?\b|static field/i }, explosive: { label: 'Explosions', match: /explosi|\bbombs?\b|missile|rocket/i }, electric: { label: 'Electricity', match: /\barcs?\b|electric|lightning/i },
    stealth: { label: 'Stealth', match: /suppressed|less noise|enemy detection|detect the wearer|smoke screen|smokescreen/i }, melee: { label: 'Melee', match: /melee|stamina/i }, sidearm: { label: 'Sidearm', match: /sidearm|one-handed|small arms fire/i }, recoil: { label: 'Recoil and handling', match: /recoil|ergonomics|drag on weapon|aim punch|weapon sway/i }, ammo: { label: 'Reload and ammunition', match: /reload speed|ammo|ammunition/i },
    sentries: { label: 'Sentries', match: /turret|manned/i }, mobility: { label: 'Mobility', match: /stamina|movement speed|running speed|jump higher|flight|sprint|difficult terrain|vehicle(?! armor)|wormhole/i }, grenades: { label: 'Throwables', match: /grenade|throwables|throwing range/i }, survival: { label: 'Survival', match: /stims?\b|injury|shield|bleeding|limb health|resuscitation|armor rating/i }, heavy: { label: 'Heavy armour', match: ANTI_TANK }, crowds: { label: 'Crowds', match: /small(?:er)? targets|infantry|anti-personnel|multiple targets|cluster|concentrated enemy|large area|wide area|shotgun/i },
  },
  derive(_t, ctx) {
    const e = ctx.equipped, p = e.primary, worn = Object.entries(e), shots = (i?: GameItem) => (i?.stats.damage ? Math.ceil(Number(ctx.config.inputs.target_health ?? 500) / i.stats.damage) : null), held = (key: string) => STRATAGEMS.filter((s) => e[s.id]?.data?.[key]).length
    return { primary_dps: dps(p), primary_magazine: p?.stats.damage != null && p.stats.capacity != null ? p.stats.damage * p.stats.capacity : null, secondary_dps: dps(e.secondary), grenade_damage: e.grenade?.stats.damage ?? null, grenade_radius: e.grenade?.stats.outer_radius ?? null, anti_tank: worn.filter(([, i]) => says(i, ANTI_TANK)).length, support_weapons: held('support'), backpacks: held('backpack'), recoil: p?.stats.recoil ?? null, primary_shots: shots(p), secondary_shots: shots(e.secondary), armor_rating: e.armor?.stats.armor_rating ?? null, speed: e.armor?.stats.speed ?? null, stamina_regen: e.armor?.stats.stamina_regen ?? null }
  },
  rules(ctx) {
    const many = (key: string) => STRATAGEMS.filter((s) => ctx.equipped[s.id]?.data?.[key]).length > 1
    const p = ctx.equipped.primary?.stats, burst = (p?.fire_rate ?? 0) >= 1000 && (p?.capacity ?? 99) < 20
    return [...(burst ? [{ level: 'warning' as const, slot: 'primary', message: 'This weapon does not fire continuously, so its damage per second is not meaningful.' }] : []), ...(many('support') ? [{ level: 'warning' as const, message: 'You can carry only one support weapon at a time.' }] : []), ...(many('backpack') ? [{ level: 'warning' as const, message: 'You can wear only one backpack at a time.' }] : [])]
  },
})

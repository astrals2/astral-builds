import type { CalcContext, GameItem, MetricDef } from '@/core/types'
import { numbered, statGame } from './shared/stat-game'

const URL = 'https://github.com/ByteSquire/TitanQuestCalculator', SLOTS = 28, TYPES = ['physical', 'pierce', 'fire', 'cold', 'lightning', 'poison', 'vitality'], ELEMENTS = ['fire', 'cold', 'lightning']
interface Skill { mastery: string; cost: number; tier: number; parent?: string; root: string; attack?: boolean; ofAttack?: boolean; temporary?: boolean; companion?: boolean; chance: number; percent: Record<string, number>; flat: Record<string, number>; own: Record<string, number>; recharge?: number; needs?: string[] }
/** Passive skills whose text says that their damage is added to weapon hits. */
const ON_WEAPON = ['earth-earth-enchantment', 'rogue-envenom-weapon', 'rogue-blade-honing', 'storm-storm-nimbus', 'warfare-battle-rage']
/** Their numbers apply only to every few hits, and the source does not say to how many. */
const CHARGED = ['rogue-calculated-strike', 'dream-psionic-touch']
const metric = (id: string, label: string, group: MetricDef['group'], formula: string, digits = 0): MetricDef => ({ id, label, format: 'number', group, higherIsBetter: true, provenance: 'estimated', digits, objective: true, formula })
const read = (i: GameItem | undefined) => i?.data as unknown as Skill | undefined, chosen = (ctx: CalcContext) => Object.entries(ctx.equipped).flatMap(([slot, i]) => (i?.kind === 'skill' ? [{ slot, item: i, s: read(i)! }] : []))
const suits = (needs: string[] | undefined, weapon: GameItem | undefined) => {
  if (!needs || !weapon) return !needs
  const types = weapon.data!.types as string[]
  return (!needs.includes('Dual Wield Only') || types.includes('Dual Wield Only')) && needs.some((n) => n !== 'Dual Wield Only' && types.includes(n))
}
/** Points: every skill at its normal highest rank, and each mastery raised to the level its deepest skill needs. */
function points(ctx: CalcContext, extra?: Skill) {
  const tiers = ctx.aux.tiers as number[], deepest: Record<string, number> = {}
  let spent = 0
  for (const s of [...chosen(ctx).map((x) => x.s), ...(extra ? [extra] : [])]) { spent += s.cost; deepest[s.mastery] = Math.max(deepest[s.mastery] ?? 0, tiers[s.tier]!) }
  return { spent: spent + Object.values(deepest).reduce((a, b) => a + b, 0), deepest, budget: Number(ctx.aux.perLevel) * (Number(ctx.config.inputs.level) - 1) }
}

export const titanQuest = statGame({
  slug: 'titan-quest', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: [{ id: 'mastery-1', label: 'First mastery', kinds: ['mastery'], group: 'Character', required: true }, { id: 'mastery-2', label: 'Second mastery', kinds: ['mastery'], group: 'Character' }, { id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Character' }, { id: 'main', label: 'Main attack', kinds: ['skill'], group: 'Character' }, ...numbered('skill', 'Skill', SLOTS, ['skill'], 'Skills')],
  kinds: { mastery: 'Masteries', weapon: 'Weapons', skill: 'Skills' },
  categories: [{ id: 'weapon', label: 'Weapon attack' }, { id: 'spell', label: 'Spell' }, { id: 'defence', label: 'Defense' }],
  limitations: ['Every skill is at its normal highest rank. Ranks added by items are left out, and so are partly raised skills.', 'Skill points come only from levels. Points from quests are extra.', 'The source has no items. Weapon damage and health are your own numbers, in the inputs.', 'Damage is for one hit of the main attack. Several projectiles, companions, retaliation and effects that weaken enemies are not counted.', 'Attributes and what they add to damage are not counted.', 'Skills with their own chance count for that share of hits. Calculated Strike and Psionic Touch charge up over several hits, so only their text is shown.', 'Which passive skills add damage to weapon hits is our reading of their text.'],
  inputs: [{ id: 'level', label: 'Level', group: 'attributes', type: 'number', min: 2, max: 85, step: 1, default: 85 }, { id: 'weapon_damage', label: 'Physical damage of your weapon', group: 'attributes', type: 'number', min: 1, max: 100_000, step: 1, default: 300 }, { id: 'health', label: 'Health from level and items', group: 'attributes', type: 'number', min: 1, max: 1_000_000, step: 1, default: 5000 }, { id: 'temporary', label: 'Temporary skills are active', group: 'conditions', type: 'boolean', default: true, help: 'For damage only. Toughness never counts them.' }],
  statLabels: { points: 'Points', tier: 'Tier', recharge: 'Recharge (s)', energy: 'Energy cost', duration: 'Duration (s)', health: 'Health', strength: 'Strength', dexterity: 'Dexterity', intelligence: 'Intelligence' },
  stats: [],
  metrics: [metric('damage', 'Damage of one hit of the main attack', 'offence', 'damage'), metric('toughness', 'Average effective health', 'defence', 'toughness'), metric('health', 'Health', 'defence', 'health'), metric('speed', 'Attack and total speed bonus (%)', 'offence', 'sum'), metric('offensive', 'Offensive Ability from skills', 'offence', 'sum'), metric('defensive', 'Defensive Ability from skills', 'defence', 'sum'), ...['strength', 'dexterity', 'intelligence', 'energy'].map((a) => metric(a, `${a[0]!.toUpperCase()}${a.slice(1)} from masteries`, 'utility', 'sum')), { ...metric('points', 'Skill points spent', 'utility', 'points'), higherIsBetter: false, objective: false }],
  formulas: [
    { id: 'damage', name: 'Damage of one hit', expression: 'Σ types (skill + modifiers + weapon) × (1 + Σ % for the type + % total damage)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'weapon', meaning: 'Weapon damage and passive skills that add to it, only for attacks that use a weapon' }] },
    { id: 'health', name: 'Health', expression: '(health from level and items + masteries + skills) × (1 + Σ %)', provenance: 'estimated', sourceUrl: URL, variables: [] },
    { id: 'toughness', name: 'Average effective health', expression: 'Average over seven damage types of health ÷ ((1 − absorption) × (1 − resistance) × (1 − dodge))', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'resistance', meaning: 'From permanent skills, at most 80% for each type. Absorption is at most 80% too' }] },
    { id: 'sum', name: 'Sum', expression: 'Σ active skills', provenance: 'estimated', sourceUrl: URL, variables: [] },
    { id: 'points', name: 'Skill points', expression: 'Σ skills + mastery levels their tiers need', provenance: 'estimated', sourceUrl: URL, variables: [] },
  ],
  fits(ctx, slot, item) {
    if (item.kind !== 'skill') return true
    const s = read(item)!, masteries = [ctx.equipped['mastery-1']?.id, ctx.equipped['mastery-2']?.id], own = ctx.equipped[slot.id]
    if (!masteries.includes(s.mastery) || !suits(s.needs, ctx.equipped.weapon)) return false
    if (slot.id === 'main') return !!s.attack
    if (s.parent && !chosen(ctx).some((x) => x.item.id === s.parent)) return false
    const p = points(ctx, own?.id === item.id ? undefined : s)
    return p.spent <= p.budget
  },
  refusal: (ctx, slot, item) => {
    const s = read(item)
    if (!s) return null
    if (![ctx.equipped['mastery-1']?.id, ctx.equipped['mastery-2']?.id].includes(s.mastery)) return `${item.name} belongs to a mastery you did not choose.`
    if (!suits(s.needs, ctx.equipped.weapon)) return `${item.name} needs another weapon.`
    if (slot.id === 'main') return `${item.name} is not an attack.`
    return s.parent && !chosen(ctx).some((x) => x.item.id === s.parent) ? `${item.name} improves a skill you did not take.` : `There are not enough points for ${item.name}.`
  },
  rules: (ctx) => { const p = points(ctx); return p.spent > p.budget && ctx.equipped.main ? [{ level: 'error', slot: 'main', message: `This needs ${p.spent} points and you have ${p.budget}.` }] : [] },
  read: () => ({}),
  derive(_t, ctx, steps): Record<string, number | null> {
    const list = chosen(ctx), p = points(ctx), main = read(ctx.equipped.main), id = ctx.equipped.main?.id, weapon = !!main?.needs
    const gains: Record<string, number> = {}, sum: Record<string, number> = {}, lasting: Record<string, number> = {}, percent: Record<string, number> = {}, flat: Record<string, number> = {}
    for (const m of ['mastery-1', 'mastery-2']) for (const [k, v] of Object.entries((ctx.equipped[m]?.data?.gains ?? {}) as Record<string, number[]>)) gains[k] = (gains[k] ?? 0) + (v[(p.deepest[ctx.equipped[m]!.id] ?? 0) - 1] ?? 0)
    const add = (to: Record<string, number>, from: Record<string, number>, share: number) => { for (const k in from) if (from[k]! > 0) to[k] = (to[k] ?? 0) + from[k]! * share }
    for (const { s, item } of list) {
      if (s.companion) continue
      const mine = s.root === id || item.id === id, other = s.ofAttack && !mine
      if (!s.temporary && s.chance === 1 && !s.attack) add(lasting, s.own, 1)
      if (s.temporary && !mine && ctx.config.inputs.temporary !== true) continue
      if (!s.attack && !other) add(sum, s.own, s.chance)
      if (other || CHARGED.includes(s.root)) continue
      if (!s.needs || weapon) add(percent, s.percent, mine ? 1 : s.chance)
      if (mine || (weapon && ON_WEAPON.includes(s.root))) add(flat, s.flat, mine ? 1 : s.chance)
    }
    if (weapon) flat.physical = (flat.physical ?? 0) + Number(ctx.config.inputs.weapon_damage)
    const health = (Number(ctx.config.inputs.health) + (gains.health ?? 0) + (lasting.health ?? 0)) * (1 + (lasting.health_percent ?? 0) / 100), cut = (v: number) => 1 - Math.min(80, v) / 100
    const toughness = TYPES.reduce((n, t) => n + health / (cut(lasting.absorption ?? 0) * cut((lasting[`resist_${t}`] ?? 0) + (ELEMENTS.includes(t) ? (lasting.resist_elemental ?? 0) : 0)) * cut(lasting.dodge ?? 0)), 0) / TYPES.length
    const damage = main ? Object.entries(flat).reduce((n, [t, v]) => n + v * (1 + ((percent[t] ?? 0) + (ELEMENTS.includes(t) ? (percent.elemental ?? 0) : 0) + (percent.total ?? 0)) / 100), 0) : null
    if (damage != null) steps.push({ label: 'Damage of one hit', value: damage })
    return { damage, toughness, health, speed: (sum.attack_speed ?? 0) + (sum.total_speed ?? 0), offensive: sum.offensive ?? 0, defensive: sum.defensive ?? 0, strength: gains.strength ?? 0, dexterity: gains.dexterity ?? 0, intelligence: gains.intelligence ?? 0, energy: gains.energy ?? 0, points: p.spent }
  },
})

import type { CalcContext, GameItem, MetricDef } from '@/core/types'
import { statGame } from './shared/stat-game'

const URL = 'https://github.com/Musholic/LastEpochPlanner', ELEMENTAL = ['fire', 'cold', 'lightning'], TYPES = ['physical', ...ELEMENTAL, 'void', 'necrotic', 'poison'], ATTRIBUTES = ['strength', 'dexterity', 'intelligence', 'attunement', 'vitality']
type Mod = [kind: string, words: string[], value: number]
interface Skill { start: Record<string, number>; tags: string[]; damage: Record<string, number>; per: [string, Mod][]; cast: number; cooldown?: number; interval?: number; eff: number; crit: number; noCrit: boolean }
const SLOTS: [string, string, string][] = [['skill', 'Skill', 'Skill'], ['weapon', 'Weapon', 'Weapons'], ['offhand', 'Off hand', 'Weapons'], ['head', 'Helmet', 'Armour'], ['body', 'Body armor', 'Armour'], ['gloves', 'Gloves', 'Armour'], ['belt', 'Belt', 'Armour'], ['boots', 'Boots', 'Armour'], ['amulet', 'Amulet', 'Accessories'], ['ring-1', 'Ring 1', 'Accessories'], ['ring-2', 'Ring 2', 'Accessories'], ['relic', 'Relic', 'Accessories']]
const metric = (id: string, label: string, group: MetricDef['group'], formula: string, digits = 0, provenance: MetricDef['provenance'] = 'calculated'): MetricDef => ({ id, label, format: 'number', group, higherIsBetter: true, provenance, digits, objective: true, formula })

/** Every number the gear and the skill give, with the words that limit it. */
function gather(ctx: CalcContext) {
  const s = ctx.equipped.skill?.data as unknown as Skill | undefined, mods = Object.entries(ctx.equipped).filter(([k]) => k !== 'skill').flatMap(([, i]) => (i?.data?.mods as Mod[] | undefined) ?? []), sum = (kind: string) => mods.reduce((n, m) => n + (m[0] === kind ? m[2] : 0), 0)
  const attributes = Object.fromEntries(ATTRIBUTES.map((a) => [a, (s?.start[a] ?? 0) + sum(a) + sum('attributes')]))
  return { s, sum, attributes, mods: [...mods, ...(s?.per ?? []).map(([a, m]): Mod => [m[0], m[1], m[2] * attributes[a]!])] }
}
/** Does every word describe this skill and this damage type? Minion bonuses are for minions only, and minions take no others. */
const applies = (s: Skill, words: string[], type?: string) => words.includes('minion') === s.tags.includes('minion') && words.every((w) => (w === 'elemental' ? ELEMENTAL.includes(type!) : TYPES.includes(w) ? w === type : s.tags.includes(w)))

export const lastEpoch = statGame({
  slug: 'last-epoch', adapterVersion: '1.0.0', sourceUrl: URL,
  slots: SLOTS.map(([id, label, group]) => ({ id, label, group, kinds: [id.replace(/-\d$/, '')], ...(id === 'skill' && { required: true }) })), classSlot: 'skill',
  kinds: { skill: 'Skills', weapon: 'Weapons', offhand: 'Off hand', head: 'Helmets', body: 'Body armor', gloves: 'Gloves', belt: 'Belts', boots: 'Boots', amulet: 'Amulets', ring: 'Rings', relic: 'Relics' },
  categories: ['Primalist', 'Mage', 'Sentinel', 'Acolyte', 'Rogue'].map((c) => ({ id: c.toLowerCase(), label: c })),
  limitations: ['Passives, the skill tree, affixes, idols, blessings and set bonuses are left out. They multiply damage, so the numbers are far below a finished character.', 'Unique items count at the middle of each range.', 'Lines with a condition, and lines that give a chance or change how a skill works, are shown but not counted.', 'Skills that hit through minions, or do no direct hit, have no damage number in the source. They are compared by increased damage.', 'Some relics, helmets and body armors belong to one class. The source does not say which.', 'Two one-handed weapons at once are not modelled.', 'The target has no resistance, armor or dodge.'],
  statLabels: { cast_time: 'Use time (s)', cooldown: 'Cooldown (s)', effectiveness: 'Added damage effectiveness (%)', crit_chance: 'Critical strike chance (%)', level: 'Level', attack_rate: 'Attack rate' },
  stats: [],
  metrics: [
    metric('dps', 'Damage per second', 'offence', 'dps', 0, 'estimated'), metric('hit', 'Damage per hit, not critical', 'offence', 'hit', 0, 'estimated'), metric('increased', 'Increased damage for this skill (%)', 'offence', 'sum'), metric('crit_chance', 'Critical strike chance (%)', 'offence', 'crit', 1, 'estimated'), metric('crit_multiplier', 'Critical strike multiplier (%)', 'offence', 'sum'), metric('speed', 'Uses per second', 'offence', 'dps', 2, 'estimated'),
    metric('health', 'Health at level 100', 'defence', 'pool', 0, 'estimated'), metric('armor', 'Armor', 'defence', 'pool', 0, 'estimated'), metric('dodge', 'Dodge rating', 'defence', 'pool', 0, 'estimated'), metric('resistances', 'Resistances, up to 75% each', 'defence', 'resist'), metric('ward', 'Ward per second', 'defence', 'sum'), metric('endurance', 'Endurance (%)', 'defence', 'sum'), metric('block', 'Block chance (%)', 'defence', 'sum'), metric('mana', 'Mana from items', 'utility', 'pool', 0, 'estimated'), ...ATTRIBUTES.map((a) => metric(a, a[0]!.toUpperCase() + a.slice(1), 'utility', 'sum')),
  ],
  formulas: [
    { id: 'hit', name: 'Damage per hit', expression: 'Σ types (base + added × effectiveness) × (1 + Σ increased) × Π more × (1 + penetration)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'added', meaning: 'Flat damage whose words all describe the skill' }, { symbol: 'penetration', meaning: 'Counts in full because the target has no resistance' }] },
    { id: 'dps', name: 'Damage per second', expression: 'Hit × (1 + chance × (multiplier − 1)) × uses per second', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'uses per second', meaning: 'Weapon attack rate for attacks × (1 + increased speed) ÷ use time, no faster than the cooldown. Skills that hit at a fixed interval count that interval while they last' }] },
    { id: 'crit', name: 'Critical strike chance', expression: '(skill base + added) × (1 + increased), at most 100%', provenance: 'estimated', sourceUrl: URL, variables: [] },
    { id: 'pool', name: 'Health, armor, dodge and mana', expression: '(base + added) × (1 + increased)', provenance: 'estimated', sourceUrl: URL, variables: [{ symbol: 'base', meaning: '1,100 health at level 100, 6 more for each Vitality; 0 for the others' }] },
    { id: 'resist', name: 'Resistances', expression: 'Σ min(75%, resistance) over the seven damage types', provenance: 'calculated', sourceUrl: URL, variables: [] },
    { id: 'sum', name: 'Sum', expression: 'Σ of the lines on your gear, plus what the skill gains from attributes', provenance: 'calculated', sourceUrl: URL, variables: [] },
  ],
  fits(ctx, slot, item) {
    const tags = (ctx.equipped.skill?.data?.tags as string[] | undefined) ?? [], w = ctx.equipped.weapon
    if (slot.id === 'weapon') return !ctx.equipped.skill || (tags.includes('bow') ? item.type === 'Bow' : !(tags.includes('melee') && item.type === 'Bow'))
    return slot.id !== 'offhand' || !w || (item.type === 'Quiver' ? w.type === 'Bow' : w.type !== 'Bow' && !w.data?.both)
  },
  refusal: (ctx, slot, item) => (slot.id === 'weapon' ? `${ctx.equipped.skill!.name} cannot be used with ${item.name}.` : item.type === 'Quiver' ? 'A quiver needs a bow.' : `${ctx.equipped.weapon!.name} leaves no free hand.`),
  read: () => ({}),
  derive(_t, ctx, steps) {
    const { s, sum, mods, attributes } = gather(ctx), w = ctx.equipped.weapon as GameItem | undefined, pool = (k: string, base = 0) => (base + sum(k)) * (1 + sum(`${k}_inc`) / 100)
    const resist = TYPES.reduce((n, t) => n + Math.min(75, mods.reduce((a, m) => a + (m[0] === 'resistance' && (!m[1].length || m[1][0] === t || (m[1][0] === 'elemental' && ELEMENTAL.includes(t))) ? m[2] : 0), 0)), 0)
    const out: Record<string, number | null> = { ...attributes, health: pool('health', 1100 + 6 * attributes.vitality!), armor: pool('armor'), dodge: pool('dodge'), mana: pool('mana'), ward: sum('ward'), endurance: sum('endurance'), block: sum('block'), resistances: resist }
    if (!s) return out
    const types = Object.keys(s.damage), main = types.length ? types : TYPES.filter((t) => s.tags.includes(t)), hits = types.length > 0
    // Damage over time bonuses do nothing for a hit.
    const total = (kind: string, type?: string) => mods.reduce((n, m) => n + (m[0] === kind && !(hits && m[1].includes('dot')) && applies(s, m[1], type) ? m[2] : 0), 0), more = (type: string) => mods.reduce((n, m) => n * (m[0] === 'more' && applies(s, m[1], type) ? 1 + m[2] / 100 : 1), 1)
    const increased = main.length ? Math.max(...main.map((t) => total('inc', t))) : total('inc'), multiplier = 200 + total('multiplier', main[0]), attack = ['melee', 'throwing', 'bow'].some((k) => s.tags.includes(k))
    const crit = s.noCrit ? 0 : Math.min(100, Math.max(0, (s.crit + total('crit', main[0])) * (1 + total('crit_inc', main[0]) / 100))), haste = 1 + total(attack ? 'attack_speed' : 'cast_speed', main[0]) / 100
    const speed = s.interval ? 1 / s.interval : Math.min((haste * (attack ? Number(w?.data?.rate ?? 1) : 1)) / s.cast, s.cooldown ? 1 / s.cooldown : Infinity)
    Object.assign(out, { increased, crit_multiplier: multiplier, crit_chance: hits ? crit : null, speed })
    if (!hits) return { ...out, hit: null, dps: null }
    // Flat damage that names no type takes the types of the skill.
    const plain = (m: Mod) => !m[1].some((x) => TYPES.includes(x) || x === 'elemental'), share = Object.values(s.damage).reduce((a, b) => a + b, 0)
    const hit = TYPES.reduce((n, t) => {
      const added = mods.reduce((a, m) => a + (m[0] !== 'flat' ? 0 : plain(m) ? (applies(s, m[1], t) ? (m[2] * (s.damage[t] ?? 0)) / share : 0) : applies(s, m[1], t) ? m[2] : 0), 0), base = (s.damage[t] ?? 0) + added * s.eff
      return n + base * (1 + total('inc', t) / 100) * more(t) * (1 + total('penetration', t) / 100)
    }, 0)
    steps.push({ label: 'Damage per hit', value: hit }, { label: 'Uses per second', value: speed })
    return { ...out, hit, dps: hit * (1 + (crit / 100) * (multiplier / 100 - 1)) * speed }
  },
})

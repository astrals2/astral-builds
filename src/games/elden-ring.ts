import type { CalcContext, CalcStep, GameAdapter, GameItem, Issue } from '@/core/types'

const ATTR = ['str', 'dex', 'int', 'fai', 'arc'] as const
type Attr = (typeof ATTR)[number]
const DAMAGE = ['physical', 'magic', 'fire', 'lightning', 'holy'] as const
const STATUS = ['poison', 'scarlet_rot', 'bleed', 'frost', 'sleep', 'madness', 'death_blight'] as const
const ALWAYS_TWO_HANDED = new Set([50, 51, 53, 56])
/** level, vigor, mind, endurance, str, dex, int, fai, arc */
const CLASSES: Record<string, number[]> = {
  Hero: [7, 14, 9, 12, 16, 9, 7, 8, 11], Warrior: [8, 11, 12, 11, 10, 16, 10, 8, 9], Astrologer: [6, 9, 15, 9, 8, 12, 16, 7, 9],
  Bandit: [5, 10, 11, 10, 9, 13, 9, 8, 14], Prisoner: [9, 11, 12, 11, 11, 14, 14, 6, 9], Vagabond: [9, 15, 10, 11, 14, 13, 9, 9, 7],
  Confessor: [10, 10, 13, 10, 12, 12, 9, 14, 9], Wretch: [1, 10, 10, 10, 10, 10, 10, 10, 10], Prophet: [7, 10, 14, 8, 11, 10, 7, 16, 10], Samurai: [9, 12, 11, 13, 12, 15, 9, 8, 8],
}
interface Stage { maxVal: number; maxGrowVal: number; adjPt: number }
interface Variant { attack: [number, number][]; scaling: [Attr, number][]; status: number[]; reinforce: number; correct: number; graphs: Record<string, number> }
interface Reinforce { attack: Record<string, number>; attributeScaling: Record<Attr, number>; statusSpEffectId1?: number; statusSpEffectId2?: number; statusSpEffectId3?: number }
interface Aux {
  graphs: Record<string, Stage[]>; corrects: Record<string, Record<string, Partial<Record<Attr, number | true>>>>
  curves: { hp: Stage[]; load: Stage[] }
  reinforce: Record<string, Reinforce[]>; statusParams: Record<string, Record<string, number>>
}

/** CalcCorrectGraph: how much of a weapon's scaling an attribute value unlocks. */
export function growth(stages: Stage[], value: number): number {
  for (let i = 1; i < stages.length; i++) {
    const a = stages[i - 1]!, b = stages[i]!
    if (value > b.maxVal && i < stages.length - 1) continue
    let t = Math.max(0, Math.min(1, (value - a.maxVal) / (b.maxVal - a.maxVal)))
    if (a.adjPt > 0) t = t ** a.adjPt
    else if (a.adjPt < 0) t = 1 - (1 - t) ** -a.adjPt
    return a.maxGrowVal + (b.maxGrowVal - a.maxGrowVal) * t
  }
  return 0
}

const ARMOUR = ['head', 'chest', 'arms', 'legs'], TALISMANS = ['talisman-1', 'talisman-2', 'talisman-3', 'talisman-4']
/** Effects of worn equipment that are always active. Multipliers default to 1. */
interface Passive { attributes?: Record<string, number>; hp?: number; load?: number; poise?: number; attack_physical?: number; taken?: Partial<Record<(typeof DAMAGE)[number], number>>; skill?: number; sorcery?: number; incantation?: number }
const worn = (ctx: CalcContext) => [...ARMOUR, ...TALISMANS].map((id) => ctx.equipped[id]).filter((i): i is GameItem => !!i)
const passives = (ctx: CalcContext) => worn(ctx).map((i) => (i.data?.passive ?? {}) as Passive)
const attribute = (ctx: CalcContext, id: string, from = passives(ctx)) => Math.min(99, Number(ctx.config.inputs[id]) + from.reduce((n, p) => n + (p.attributes?.[id] ?? 0), 0))
const product = (from: Passive[], key: 'hp' | 'load' | 'poise' | 'attack_physical' | 'skill' | 'sorcery' | 'incantation') => from.reduce((n, p) => n * (p[key] ?? 1), 1)
const load = (ctx: CalcContext) => ({
  weight: [ctx.equipped.weapon, ...worn(ctx)].reduce((n, i) => n + (i?.stats.weight ?? 0), 0),
  max: growth((ctx.aux as unknown as Aux).curves.load, attribute(ctx, 'endurance')) * product(passives(ctx), 'load'),
})
function takesAsh(weapon: GameItem, ash: GameItem, affinity: unknown): boolean {
  const types = (weapon.data?.ashTypes ?? []) as string[]
  return types.some((t) => (ash.data?.types as string[]).includes(t)) && (ash.data?.affinities as string[]).includes(String(affinity))
}

function setup(ctx: CalcContext) {
  const weapon = ctx.equipped.weapon, input = ctx.config.inputs, from = passives(ctx)
  const raw = Object.fromEntries(ATTR.map((a) => [a, attribute(ctx, a, from)])) as Record<Attr, number>
  if (!weapon?.data) return { raw, weapon: undefined }
  const d = weapon.data as { weaponType: number; requirements: Partial<Record<Attr, number>>; paired: boolean; caster: string | null; affinities: Record<string, Variant> }
  const names = Object.keys(d.affinities), wanted = String(input.affinity)
  // Somber weapons have one variant, so the affinity choice does not apply to them.
  const affinity = names.length === 1 ? names[0]! : wanted
  const variant = d.affinities[affinity]
  const two = ALWAYS_TWO_HANDED.has(d.weaponType) || (input.two_handing === true && !d.paired)
  const eff = two ? { ...raw, str: Math.floor(raw.str * 1.5) } : raw
  return { raw, eff, weapon, d, names, affinity, variant, unmet: ATTR.filter((a) => eff[a] < (d.requirements[a] ?? 0)) }
}

export const eldenRing: GameAdapter = {
  slug: 'elden-ring', adapterVersion: '2.0.0',
  slots: [{ id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Armament', required: true }, { id: 'ash', label: 'Ash of War', kinds: ['ash'], group: 'Armament' },
    ...ARMOUR.map((id) => ({ id, label: id[0]!.toUpperCase() + id.slice(1), kinds: [id], group: 'Armour' })), ...TALISMANS.map((id, i) => ({ id, label: `Talisman ${i + 1}`, kinds: ['talisman'], group: 'Talismans' }))],
  inputs: [
    { id: 'class', label: 'Starting class', group: 'attributes', type: 'select', default: 'Vagabond', options: Object.keys(CLASSES).map((c) => ({ value: c, label: c })), help: 'Sets the lowest value each attribute can have.' },
    ...(['vigor', 'mind', 'endurance'] as const).map((id) => ({ id, label: id[0]!.toUpperCase() + id.slice(1), group: 'attributes' as const, type: 'number' as const, default: id === 'vigor' ? 40 : 15, min: 1, max: 99 })),
    ...ATTR.map((id) => ({ id, label: { str: 'Strength', dex: 'Dexterity', int: 'Intelligence', fai: 'Faith', arc: 'Arcane' }[id], group: 'attributes' as const, type: 'number' as const, default: { str: 20, dex: 40, int: 9, fai: 9, arc: 9 }[id], min: 1, max: 99 })),
    { id: 'upgrade', label: 'Upgrade level', group: 'conditions', type: 'number', default: 25, min: 0, max: 25, help: 'Somber weapons stop at +10; higher values are treated as +10.' },
    { id: 'affinity', label: 'Affinity', group: 'conditions', type: 'select', default: 'Standard',
      options: (ctx) => Object.keys((ctx.equipped.weapon?.data as { affinities?: object } | undefined)?.affinities ?? { Standard: 1 }).map((a) => ({ value: a, label: a })) },
    { id: 'two_handing', label: 'Two-handing', group: 'conditions', type: 'boolean', default: false, help: 'Multiplies Strength by 1.5, except for paired weapons.' },
  ],
  metrics: [
    { id: 'ar_total', label: 'Attack rating', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0, formula: 'attack-rating' },
    ...DAMAGE.map((t) => ({ id: `ar_${t}`, label: `${t[0]!.toUpperCase()}${t.slice(1)} attack`, format: 'number' as const, group: 'offence' as const, higherIsBetter: true, provenance: 'calculated' as const, digits: 0, formula: 'attack-rating' })),
    { id: 'spell_scaling', label: 'Spell scaling', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0, formula: 'attack-rating' },
    { id: 'spell_power', label: 'Spell scaling with talismans', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0, formula: 'attack-rating' },
    { id: 'skill_hit', label: 'Skill: strongest hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'estimated', objective: true, digits: 0, formula: 'skill' },
    ...STATUS.map((s) => ({ id: s, label: `${s === 'bleed' ? 'Hemorrhage' : s === 'frost' ? 'Frostbite' : s.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())} build-up`, format: 'number' as const, group: 'offence' as const, higherIsBetter: true, provenance: 'calculated' as const, objective: ['bleed', 'frost', 'poison'].includes(s), digits: 0, formula: 'attack-rating' })),
    { id: 'hp', label: 'HP', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0 },
    { id: 'ehp', label: 'Effective HP against physical damage', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0, formula: 'ehp' },
    ...DAMAGE.map((t) => ({ id: `negation_${t}`, label: `${t[0]!.toUpperCase()}${t.slice(1)} damage negation`, format: 'percent' as const, group: 'defence' as const, higherIsBetter: true, provenance: 'calculated' as const, formula: 'ehp' })),
    { id: 'poise', label: 'Poise', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0 },
    { id: 'weight', label: 'Weight carried', format: 'number', group: 'cost', higherIsBetter: false, provenance: 'calculated', digits: 1 },
    { id: 'max_load', label: 'Equip load limit', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'calculated', digits: 1 },
    { id: 'load', label: 'Equip load used', format: 'percent', group: 'cost', higherIsBetter: false, provenance: 'calculated' },
    { id: 'level', label: 'Character level', format: 'number', group: 'cost', higherIsBetter: false, provenance: 'calculated', digits: 0, formula: 'level' },
  ],
  formulas: [
    { id: 'attack-rating', name: 'Attack rating', expression: 'AR(type) = Base × Reinforce × (1 + Σ Scaling(attr) × ReinforceScaling(attr) × Growth(attr))', provenance: 'calculated', sourceUrl: 'https://github.com/ThomasJClark/elden-ring-weapon-calculator',
      variables: [{ symbol: 'Base', meaning: 'Unupgraded attack of that damage type, from the regulation file' }, { symbol: 'Reinforce', meaning: 'Multiplier for the upgrade level' }, { symbol: 'Scaling', meaning: 'Weapon scaling for the attribute, as a fraction' }, { symbol: 'Growth', meaning: 'Share of scaling unlocked at your attribute value; this curve is where soft caps come from' }],
      notes: 'If a requirement is unmet, scaling is replaced by a 40% penalty for the damage types that attribute feeds.' },
    { id: 'ehp', name: 'Effective HP', expression: 'EHP = HP(Vigor) × Talismans ÷ Π(1 − Negation)', provenance: 'calculated', sourceUrl: 'https://github.com/EldenRingDatabase/erdb', variables: [{ symbol: 'Negation', meaning: 'Physical damage negation of each armour piece and talisman, against enemies. Pieces multiply; they do not add' }], notes: 'Defence from your level and attributes is not included. Keep equip load under 70% to roll normally.' },
    { id: 'skill', name: 'Strongest hit of the skill', expression: 'Skill = Attack rating × MV ÷ 100 × Talismans', provenance: 'estimated', sourceUrl: 'https://github.com/FueledByRedBull/tarnisheds-arsenal', variables: [{ symbol: 'MV', meaning: 'Motion value of the strongest single hit of that ash with your weapon type' }], notes: 'Before enemy defence. Other hits of the skill, buffs, and projectiles with their own damage are not counted.' },
    { id: 'level', name: 'Character level', expression: 'Level = (sum of all eight attributes) − 79', provenance: 'calculated', sourceUrl: 'https://eldenring.fanapis.com/docs', variables: [{ symbol: '79', meaning: 'Constant that holds for all ten starting classes' }] },
  ],
  categories: [{ id: 'strength', label: 'Strength' }, { id: 'dexterity', label: 'Dexterity' }, { id: 'intelligence', label: 'Intelligence' }, { id: 'faith', label: 'Faith' }, { id: 'arcane', label: 'Arcane' }, { id: 'bleed', label: 'Hemorrhage' }, { id: 'pve', label: 'PvE' }, { id: 'pvp', label: 'PvP' }],
  kinds: { weapon: 'Weapons', ash: 'Ashes of War', head: 'Helms', chest: 'Chest armour', arms: 'Gauntlets', legs: 'Leg armour', talisman: 'Talismans' },
  statLabels: { weight: 'Weight', poise: 'Poise', motion_value: 'Motion value, strongest hit', ...Object.fromEntries(DAMAGE.map((t) => [`neg_${t}`, `${t[0]!.toUpperCase()}${t.slice(1)} negation (%)`])), immunity: 'Immunity', robustness: 'Robustness', focus: 'Focus', vitality: 'Vitality', attack_physical: 'Physical attack', attack_magic: 'Magic attack', attack_fire: 'Fire attack', attack_lightning: 'Lightning attack', attack_holy: 'Holy attack', req_str: 'Requires STR', req_dex: 'Requires DEX', req_int: 'Requires INT', req_fai: 'Requires FAI', req_arc: 'Requires ARC', scale_str: 'STR scaling', scale_dex: 'DEX scaling', scale_int: 'INT scaling', scale_fai: 'FAI scaling', scale_arc: 'ARC scaling' },
  limitations: [
    'Attack rating is the number on the status screen, not damage dealt. Enemy defence, negation, motion values and attack speed are not modelled.',
    'Spells and buffs are not in the dataset. Armour and talismans come from patch 1.10, so nothing from Shadow of the Erdtree is included for them.',
    'Only equipment effects that are always active are counted. Those that need low HP, a kind of attack or repeated hits are shown as text.',
    'A weapon with no ash equipped keeps its own skill, which is named but not calculated.',
  ],
  accepts(ctx, slot, item) {
    if (slot.id === 'ash') return !!ctx.equipped.weapon && takesAsh(ctx.equipped.weapon, item, ctx.config.inputs.affinity)
    return !TALISMANS.includes(slot.id) || !TALISMANS.some((id) => id !== slot.id && ctx.equipped[id]?.data?.group === item.data?.group)
  },
  allocation(ctx) {
    const floor = CLASSES[String(ctx.config.inputs.class)] ?? CLASSES.Vagabond!
    const inputs = ATTR.map((id, i) => ({ id, min: Math.min(floor[4 + i]!, Number(ctx.config.inputs[id])), max: 99 }))
    return { inputs, total: ATTR.reduce((n, a) => n + Number(ctx.config.inputs[a]), 0) }
  },
  validate(ctx) {
    const issues: Issue[] = [], s = setup(ctx)
    const floor = CLASSES[String(ctx.config.inputs.class)]
    if (floor) ['vigor', 'mind', 'endurance', ...ATTR].forEach((a, i) => {
      if (Number(ctx.config.inputs[a]) < floor[i + 1]!) issues.push({ level: 'warning', message: `${String(ctx.config.inputs.class)} starts with ${floor[i + 1]} ${a.toUpperCase()}, so a lower value is not reachable.` })
    })
    const ash = ctx.equipped.ash, seen = new Map<unknown, GameItem>()
    for (const id of TALISMANS) {
      const t = ctx.equipped[id], other = t && seen.get(t.data?.group)
      if (t && other) issues.push({ level: 'error', slot: id, message: other.id === t.id ? `${t.name} is equipped twice.` : `${t.name} and ${other.name} cannot be worn together.` })
      if (t) seen.set(t.data?.group, t)
    }
    if (worn(ctx).length) {
      const { weight, max } = load(ctx)
      if (weight > max) issues.push({ level: 'error', message: `This equipment weighs ${weight.toFixed(1)} and your limit is ${max.toFixed(1)}. Raise endurance or wear something lighter.` })
      else if (weight >= max * 0.7) issues.push({ level: 'warning', message: 'At 70% of your equip load or more, rolls are slow.' })
    }
    if (ash && !s.weapon) issues.push({ level: 'error', slot: 'ash', message: 'Choose a weapon before adding an ash of war.' })
    if (!s.weapon) return issues
    if (ash && !takesAsh(s.weapon, ash, ctx.config.inputs.affinity)) issues.push({ level: 'error', slot: 'ash', message: `${s.weapon.name} cannot take ${ash.name}.` })
    if (!s.variant) issues.push({ level: 'error', slot: 'weapon', message: `${s.weapon.name} cannot take the ${s.affinity} affinity.` })
    for (const a of s.unmet) issues.push({ level: 'warning', slot: 'weapon', message: `${s.weapon.name} needs ${s.d.requirements[a]} ${a.toUpperCase()}; you have ${s.eff[a]}. Damage is penalised.` })
    return issues
  },
  calculate(ctx) {
    const metrics: Record<string, number | null> = Object.fromEntries(eldenRing.metrics.map((m) => [m.id, null])), steps: CalcStep[] = []
    metrics.level = ['vigor', 'mind', 'endurance', ...ATTR].reduce((n, a) => n + Number(ctx.config.inputs[a]), 0) - 79
    const aux = ctx.aux as unknown as Aux, from = passives(ctx), { weight, max } = load(ctx)
    const taken = (t: (typeof DAMAGE)[number]) => worn(ctx).reduce((n, i) => n * ((i.data?.taken as Record<string, number> | undefined)?.[t] ?? 1), 1) * from.reduce((n, p) => n * (p.taken?.[t] ?? 1), 1)
    const hp = growth(aux.curves.hp, attribute(ctx, 'vigor', from)) * product(from, 'hp')
    Object.assign(metrics, { hp, ehp: hp / taken('physical'), weight, max_load: max, load: weight / max, poise: worn(ctx).reduce((n, i) => n + (i.stats.poise ?? 0), 0) / product(from, 'poise') })
    for (const t of DAMAGE) metrics[`negation_${t}`] = 1 - taken(t)
    const s = setup(ctx)
    if (!s.weapon || !s.variant) return { metrics, steps }
    const v = s.variant
    const levels = aux.reinforce[v.reinforce]!, up = Math.min(levels.length - 1, Math.round(Number(ctx.config.inputs.upgrade))), r = levels[up]!
    const attack: Record<number, number> = {}
    for (const [t, n] of v.attack) attack[t] = n * (r.attack[t] ?? 0)
    v.status.forEach((id, i) => { if (id) Object.assign(attack, aux.statusParams[id + ([r.statusSpEffectId1, r.statusSpEffectId2, r.statusSpEffectId3][i] ?? 0)]) })
    const base = Object.fromEntries(v.scaling) as Partial<Record<Attr, number>>
    let total = 0, spell = 0
    for (let t = 0; t < 12; t++) {
      const isDamage = t < 5, power = (attack[t] ?? 0) * (t === 0 ? product(from, 'attack_physical') : 1)
      if (!power && !s.d.caster) continue
      const feeds: Partial<Record<Attr, number | true>> = isDamage ? (aux.corrects[v.correct]?.[t] ?? {}) : [5, 7, 9, 10].includes(t) ? { arc: true } : {}
      const graph = aux.graphs[v.graphs[t] ?? (isDamage ? 0 : 6)]!
      let mult = 1
      if (s.unmet.some((a) => feeds[a])) mult = 0.6
      else for (const a of ATTR) {
        const f = feeds[a], b = base[a]
        if (!f || (f === true && !b)) continue
        const scale = f === true ? b! * r.attributeScaling[a] : f * r.attributeScaling[a]
        const part = growth(graph, isDamage ? s.eff[a] : s.raw[a]) * scale
        mult += part
        if (power && isDamage) steps.push({ label: `${DAMAGE[t]} from ${a.toUpperCase()}`, value: power * part, detail: `${(scale * 100).toFixed(1)}% scaling` })
      }
      if (power) {
        metrics[isDamage ? `ar_${DAMAGE[t]}` : STATUS[t - 5]!] = power * mult
        if (isDamage) { total += power * mult; steps.push({ label: `Base ${DAMAGE[t]} at +${up}`, value: power }) }
      }
      if (isDamage && s.d.caster) spell = Math.max(spell, 100 * mult)
    }
    metrics.ar_total = total
    const ash = ctx.equipped.ash, hits = (ash?.data?.hits ?? {}) as Record<string, number>, mv = Math.max(hits.any ?? 0, hits[s.weapon.type ?? ''] ?? 0)
    if (mv) { metrics.skill_hit = total * (mv / 100) * product(from, 'skill'); steps.push({ label: `${ash!.name}, strongest hit`, value: metrics.skill_hit, detail: `Motion value ${mv}` }) }
    if (s.d.caster) { metrics.spell_scaling = spell; metrics.spell_power = spell * product(from, s.d.caster === 'sorcery' ? 'sorcery' : 'incantation') }
    steps.push({ label: 'Attack rating', value: total })
    return { metrics, steps }
  },
}

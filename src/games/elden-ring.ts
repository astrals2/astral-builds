import type { CalcContext, CalcStep, GameAdapter, Issue } from '@/core/types'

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

function setup(ctx: CalcContext) {
  const weapon = ctx.equipped.weapon, input = ctx.config.inputs
  const raw = Object.fromEntries(ATTR.map((a) => [a, Number(input[a])])) as Record<Attr, number>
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
  slug: 'elden-ring', adapterVersion: '1.0.0',
  slots: [{ id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Armament', required: true }],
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
    ...STATUS.map((s) => ({ id: s, label: `${s === 'bleed' ? 'Hemorrhage' : s === 'frost' ? 'Frostbite' : s.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())} build-up`, format: 'number' as const, group: 'offence' as const, higherIsBetter: true, provenance: 'calculated' as const, objective: ['bleed', 'frost', 'poison'].includes(s), digits: 0, formula: 'attack-rating' })),
    { id: 'level', label: 'Character level', format: 'number', group: 'cost', higherIsBetter: false, provenance: 'calculated', digits: 0, formula: 'level' },
  ],
  formulas: [
    { id: 'attack-rating', name: 'Attack rating', expression: 'AR(type) = Base × Reinforce × (1 + Σ Scaling(attr) × ReinforceScaling(attr) × Growth(attr))', provenance: 'calculated', sourceUrl: 'https://github.com/ThomasJClark/elden-ring-weapon-calculator',
      variables: [{ symbol: 'Base', meaning: 'Unupgraded attack of that damage type, from the regulation file' }, { symbol: 'Reinforce', meaning: 'Multiplier for the upgrade level' }, { symbol: 'Scaling', meaning: 'Weapon scaling for the attribute, as a fraction' }, { symbol: 'Growth', meaning: 'Share of scaling unlocked at your attribute value; this curve is where soft caps come from' }],
      notes: 'If a requirement is unmet, scaling is replaced by a 40% penalty for the damage types that attribute feeds.' },
    { id: 'level', name: 'Character level', expression: 'Level = (sum of all eight attributes) − 79', provenance: 'calculated', sourceUrl: 'https://eldenring.fanapis.com/docs', variables: [{ symbol: '79', meaning: 'Constant that holds for all ten starting classes' }] },
  ],
  categories: [{ id: 'strength', label: 'Strength' }, { id: 'dexterity', label: 'Dexterity' }, { id: 'intelligence', label: 'Intelligence' }, { id: 'faith', label: 'Faith' }, { id: 'arcane', label: 'Arcane' }, { id: 'bleed', label: 'Hemorrhage' }, { id: 'pve', label: 'PvE' }, { id: 'pvp', label: 'PvP' }],
  kinds: { weapon: 'Weapons' },
  statLabels: { attack_physical: 'Physical attack', attack_magic: 'Magic attack', attack_fire: 'Fire attack', attack_lightning: 'Lightning attack', attack_holy: 'Holy attack', req_str: 'Requires STR', req_dex: 'Requires DEX', req_int: 'Requires INT', req_fai: 'Requires FAI', req_arc: 'Requires ARC', scale_str: 'STR scaling', scale_dex: 'DEX scaling', scale_int: 'INT scaling', scale_fai: 'FAI scaling', scale_arc: 'ARC scaling' },
  limitations: [
    'Attack rating is the number on the status screen, not damage dealt. Enemy defence, negation, motion values and attack speed are not modelled.',
    'Armour, talismans, ashes of war, spells and buffs are not in the dataset yet.',
  ],
  accepts: (ctx, slot, item) => slot.id !== 'weapon' || item.kind === 'weapon',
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
    if (!s.weapon) return issues
    if (!s.variant) issues.push({ level: 'error', slot: 'weapon', message: `${s.weapon.name} cannot take the ${s.affinity} affinity.` })
    for (const a of s.unmet) issues.push({ level: 'warning', slot: 'weapon', message: `${s.weapon.name} needs ${s.d.requirements[a]} ${a.toUpperCase()}; you have ${s.eff[a]}. Damage is penalised.` })
    return issues
  },
  calculate(ctx) {
    const metrics: Record<string, number | null> = Object.fromEntries(eldenRing.metrics.map((m) => [m.id, null])), steps: CalcStep[] = []
    metrics.level = ['vigor', 'mind', 'endurance', ...ATTR].reduce((n, a) => n + Number(ctx.config.inputs[a]), 0) - 79
    const s = setup(ctx)
    if (!s.weapon || !s.variant) return { metrics, steps }
    const aux = ctx.aux as unknown as Aux, v = s.variant
    const levels = aux.reinforce[v.reinforce]!, up = Math.min(levels.length - 1, Math.round(Number(ctx.config.inputs.upgrade))), r = levels[up]!
    const attack: Record<number, number> = {}
    for (const [t, n] of v.attack) attack[t] = n * (r.attack[t] ?? 0)
    v.status.forEach((id, i) => { if (id) Object.assign(attack, aux.statusParams[id + ([r.statusSpEffectId1, r.statusSpEffectId2, r.statusSpEffectId3][i] ?? 0)]) })
    const base = Object.fromEntries(v.scaling) as Partial<Record<Attr, number>>
    let total = 0, spell = 0
    for (let t = 0; t < 12; t++) {
      const isDamage = t < 5, power = attack[t] ?? 0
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
    if (s.d.caster) metrics.spell_scaling = spell
    steps.push({ label: 'Attack rating', value: total })
    return { metrics, steps }
  },
}

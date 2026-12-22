/** Rules World and Wilds share. Each game passes in its own tables. */
import type { CalcContext, CalcStep, GameAdapter, GameItem, Issue, SlotDef } from '@/core/types'

export interface SkillEffect { attack?: number; attackPct?: number; affinity?: number; woundAffinity?: number; critDamage?: number; element?: number; elementPct?: number; defense?: number; sharpness?: number }
/** Skills tied to one kind of attack, even where the game text does not say so. */
const SPECIFIC_NAMES = new Set(['Critical Draw', 'Punishing Draw', 'Airborne', 'Rapid Morph', 'Artillery', 'Fortify'])
const SPECIFIC_TEXT = /draw attack|jumping|morph attack|each attack|shelling/i
/** Text made only of plain bonuses. If anything is left over, there is a condition we must respect. */
const PLAIN = /(?:(?:fire|water|thunder|ice|dragon) )?attack \+\d+(?:\.\d+)?%?|affinity \+-?\d+%|bonus: \+\d+|defense \+\d+%?|weapon sharpness \+\d+|increases damage dealt by critical hits (?:by|to) \d+%|elemental resistance \+\d+|[.,\s]/gi
const ELEMENTS = ['fire', 'water', 'thunder', 'ice', 'dragon'] as const
const COLOURS = ['red', 'orange', 'yellow', 'green', 'blue', 'white', 'purple'] as const
export type Colour = (typeof COLOURS)[number]

/** Read the numbers out of an in-game skill description. Text it does not understand yields nothing. */
export function parseSkillText(text: string): SkillEffect {
  const out: SkillEffect = {}, n = (re: RegExp) => { const m = re.exec(text); return m ? Number(m[1]) : undefined }
  const put = (k: keyof SkillEffect, v: number | undefined) => { if (v !== undefined) out[k] = v }
  const elemental = /\b(fire|water|thunder|ice|dragon) attack\b/i.test(text)
  if (elemental) {
    put('elementPct', n(/attack \+(\d+(?:\.\d+)?)%/i)); put('element', n(/Bonus: \+(\d+)/i) ?? n(/attack \+(\d+)(?![\d.%])/i))
    return out
  }
  put('attackPct', n(/attack(?: power)?(?: by)? \+?(\d+(?:\.\d+)?)%/i))
  put('attack', n(/attack \+(\d+)(?![\d.%])/i) ?? (out.attackPct !== undefined ? n(/Bonus: \+(\d+)/i) : undefined))
  put('affinity', n(/affinity(?: by)? \+?(-?\d+)%/i) ?? n(/(\d+)% increased affinity/i))
  if (out.affinity !== undefined) put('woundAffinity', n(/extra (\d+)% on wound/i))
  put('critDamage', n(/critical hits (?:by|to) (\d+)%/i))
  put('defense', n(/defense(?: by)? \+?(\d+)(?![\d.%])/i))
  put('sharpness', n(/sharpness \+(\d+)/i))
  return out
}

export type Scope = 'always' | 'weak_point' | 'conditional' | 'specific'
/** When does a skill's bonus apply? Unclear text counts as conditional, never as permanent. */
export function skillScope(name: string, text: string): Scope {
  if (SPECIFIC_NAMES.has(name) || SPECIFIC_TEXT.test(text)) return 'specific'
  if (text.replace(PLAIN, '') === '') return 'always'
  return /weak (point|spot)/i.test(text) ? 'weak_point' : 'conditional'
}

interface Skill { name: string; level: number }
interface AuxSkill { description: string; ranks: { level: number; text: string }[]; /** Top levels that need another skill. */ secret?: number; unlockedBy?: string }
interface AuxSet { pieces: number; skill: string | null; level: number; text: string }
export interface MhRules {
  slug: string; adapterVersion: string; decoSlots: SlotDef[]
  /** Which gear supplies slots for a group of decorations. */
  decoGroups: { prefix: string; from: string[] }[]
  sharpnessRaw: Record<Colour, number>; sharpnessElement: Record<Colour, number>
  /** False where charms are random and cannot be listed. */
  charm?: false
  /** How many times larger the game shows element than it counts. */
  elementShown?: number
  defenceLabel?: string
  sets(item: GameItem): string[]; kinds: Record<string, string>; source: string; limitations: string[]
}
const ARMOUR = ['head', 'chest', 'gloves', 'waist', 'legs']
const d = <T,>(item: GameItem | undefined, key: string): T | undefined => item?.data?.[key] as T | undefined

export function createMonsterHunter(rules: MhRules): GameAdapter {
  const shown = rules.elementShown ?? 10
  const slots: SlotDef[] = [
    { id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Weapon', required: true },
    ...ARMOUR.map((id) => ({ id, label: { head: 'Head', chest: 'Chest', gloves: 'Arms', waist: 'Waist', legs: 'Legs' }[id]!, kinds: [id], group: 'Armour' })),
    ...(rules.charm === false ? [] : [{ id: 'charm', label: 'Charm', kinds: ['charm'], group: 'Armour' }]), ...rules.decoSlots,
  ]
  function skillsOf(ctx: CalcContext) {
    const aux = ctx.aux as { skills: Record<string, AuxSkill>; sets: Record<string, AuxSet[]> }
    const levels = new Map<string, number>(), pieces = new Map<string, number>()
    for (const s of slots) {
      const item = ctx.equipped[s.id]
      for (const k of d<Skill[]>(item, 'skills') ?? []) levels.set(k.name, (levels.get(k.name) ?? 0) + k.level)
      if (item && ARMOUR.includes(s.id)) for (const set of rules.sets(item)) pieces.set(set, (pieces.get(set) ?? 0) + 1)
    }
    const bonuses: { name: string; text: string }[] = []
    for (const [set, count] of pieces) for (const b of aux.sets[set] ?? []) if (count >= b.pieces) {
      if (b.skill && aux.skills[b.skill] && b.level) levels.set(b.skill, Math.max(levels.get(b.skill) ?? 0, b.level))
      else bonuses.push({ name: `${set} (${b.pieces})`, text: b.text })
    }
    const active = [...levels].flatMap(([name, level]) => {
      const def = aux.skills[name]
      if (!def) return []
      const capped = Math.min(level, def.ranks.length - (def.secret && !levels.has(def.unlockedBy ?? '') ? def.secret : 0)), rank = def.ranks[capped - 1]
      return rank ? [{ name, level: capped, wasted: level - capped, text: rank.text }] : []
    })
    return { active, bonuses }
  }
  const adapter: GameAdapter = {
    slug: rules.slug, adapterVersion: rules.adapterVersion, slots, kinds: rules.kinds, limitations: rules.limitations,
    inputs: [
      { id: 'weak_point', label: 'Hitting weak points', group: 'conditions', type: 'boolean', default: false, help: 'Turns on skills that need a weak point.' },
      { id: 'wounded', label: 'Part is wounded', group: 'conditions', type: 'boolean', default: false },
      { id: 'conditional', label: 'Conditional skills active', group: 'conditions', type: 'boolean', default: false, help: 'Counts every "while active" skill at full value. Real uptime is lower.' },
      { id: 'motion_value', label: 'Motion value', group: 'target', type: 'number', default: 100, min: 1, max: 1000, help: 'Strength of the attack you are testing.' },
      { id: 'hitzone_raw', label: 'Raw hitzone', group: 'target', type: 'number', default: 45, min: 0, max: 150 },
      { id: 'hitzone_element', label: 'Element hitzone', group: 'target', type: 'number', default: 15, min: 0, max: 100 },
      { id: 'sharpness', label: 'Sharpness', group: 'conditions', type: 'select', default: 'best', options: [{ value: 'best', label: 'Best available' }, ...COLOURS.map((c) => ({ value: c, label: c[0]!.toUpperCase() + c.slice(1) }))] },
    ],
    metrics: [
      { id: 'efr', label: 'Effective raw', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, formula: 'efr' },
      { id: 'element', label: 'Effective element', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, formula: 'element' },
      { id: 'expected_hit', label: 'Expected hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'estimated', objective: true, formula: 'hit' },
      { id: 'true_raw', label: 'Raw after skills', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', formula: 'efr' },
      { id: 'affinity', label: 'Affinity', format: 'percent', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0 },
      { id: 'defense', label: rules.defenceLabel ?? 'Defence (max upgrade)', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0 },
      ...ELEMENTS.map((e) => ({ id: `res_${e}`, label: `${e[0]!.toUpperCase()}${e.slice(1)} resistance`, format: 'number' as const, group: 'defence' as const, higherIsBetter: true, provenance: 'calculated' as const, digits: 0 })),
      { id: 'skill_levels', label: 'Active skill levels', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0 },
      { id: 'wasted', label: 'Skill levels over the cap', format: 'number', group: 'cost', higherIsBetter: false, provenance: 'calculated', digits: 0 },
    ],
    formulas: [
      { id: 'efr', name: 'Effective raw', expression: 'EFR = (Raw × (1 + Attack%) + Attack) × Sharpness × (1 + Affinity × CritBonus)', provenance: 'community', sourceUrl: rules.source,
        variables: [{ symbol: 'Raw', meaning: 'True raw, without the display multiplier' }, { symbol: 'Sharpness', meaning: 'Raw multiplier of the sharpness colour' }, { symbol: 'Affinity', meaning: 'Critical chance, from −100% to 100%' }, { symbol: 'CritBonus', meaning: '25%, or the Critical Boost value. Negative affinity always costs 25%' }] },
      { id: 'element', name: 'Effective element', expression: `Element = (Displayed${shown === 1 ? '' : ` ÷ ${shown}`} × (1 + Element%) + Bonus${shown === 1 ? '' : ` ÷ ${shown}`}) × ElementSharpness`, provenance: 'community', sourceUrl: rules.source, variables: [{ symbol: 'Displayed', meaning: 'Element value shown in game' }, { symbol: 'ElementSharpness', meaning: 'Element multiplier of the sharpness colour' }] },
      { id: 'hit', name: 'Expected hit', expression: 'Hit = EFR × MV ÷ 100 × RawHitzone ÷ 100 + Element × ElementHitzone ÷ 100', provenance: 'estimated', sourceUrl: rules.source, variables: [{ symbol: 'MV', meaning: 'Motion value you entered' }, { symbol: 'Hitzone', meaning: 'How much damage the part lets through' }], notes: 'Rounding and quest defence are not applied.' },
    ],
    categories: [...['great-sword', 'long-sword', 'sword-and-shield', 'dual-blades', 'hammer', 'hunting-horn', 'lance', 'gunlance', 'switch-axe', 'charge-blade', 'insect-glaive', 'light-bowgun', 'heavy-bowgun', 'bow'].map((id) => ({ id, label: id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) })), { id: 'raw', label: 'Raw' }, { id: 'elemental', label: 'Elemental' }, { id: 'defensive', label: 'Defensive' }],
    statLabels: { raw: 'True raw', display: 'Displayed attack', affinity: 'Affinity (%)', defense: 'Max defence', defense_base: 'Base defence', slot: 'Decoration size', ...Object.fromEntries(ELEMENTS.flatMap((e) => [[`res_${e}`, `${e[0]!.toUpperCase()}${e.slice(1)} res`], [`element_${e}`, `${e[0]!.toUpperCase()}${e.slice(1)}`], [`element_${e}_hidden`, `${e[0]!.toUpperCase()}${e.slice(1)} (hidden)`]])) },
    accepts(ctx, slot, item) {
      const group = rules.decoGroups.find((g) => slot.id.startsWith(g.prefix))
      if (!group) return true
      return group.from.flatMap((g) => d<number[]>(ctx.equipped[g], 'slots') ?? []).some((size) => size >= (item.stats.slot ?? 1))
    },
    validate(ctx) {
      const issues: Issue[] = []
      for (const g of rules.decoGroups) {
        const holes = g.from.flatMap((s) => d<number[]>(ctx.equipped[s], 'slots') ?? []).sort((a, b) => b - a)
        const decos = rules.decoSlots.filter((s) => s.id.startsWith(g.prefix) && ctx.equipped[s.id]).map((s) => ({ slot: s.id, item: ctx.equipped[s.id]! })).sort((a, b) => (b.item.stats.slot ?? 1) - (a.item.stats.slot ?? 1))
        decos.forEach(({ slot, item }, i) => {
          if ((holes[i] ?? 0) < (item.stats.slot ?? 1)) issues.push({ level: 'error', slot, message: `${item.name} has no free slot of size ${item.stats.slot}. Your gear has: ${holes.join(', ') || 'none'}.` })
        })
      }
      const { active } = skillsOf(ctx)
      for (const s of active) if (s.wasted > 0) issues.push({ level: 'warning', message: `${s.name} is ${s.wasted} over its maximum of ${s.level}.` })
      return issues
    },
    calculate(ctx) {
      const metrics: Record<string, number | null> = Object.fromEntries(adapter.metrics.map((m) => [m.id, null])), steps: CalcStep[] = []
      const { active, bonuses } = skillsOf(ctx), input = ctx.config.inputs, weapon = ctx.equipped.weapon
      const sum: Required<SkillEffect> = { attack: 0, attackPct: 0, affinity: 0, woundAffinity: 0, critDamage: 25, element: 0, elementPct: 0, defense: 0, sharpness: 0 }
      const element = d<{ type: string; damage: number; hidden?: boolean; kind?: string } | null>(weapon, 'element')
      for (const s of [...active, ...bonuses.map((b) => ({ ...b, level: 0 }))]) {
        const scope = skillScope(s.name, s.text)
        const on = scope === 'always' || (scope === 'weak_point' ? input.weak_point === true : scope === 'conditional' && input.conditional === true)
        const e = parseSkillText(s.text), kind = /\b(fire|water|thunder|ice|dragon) attack\b/i.exec(s.text)?.[1]?.toLowerCase()
        if (!Object.keys(e).length) continue
        const relevant = !kind || kind === element?.type
        steps.push({ label: s.level ? `${s.name} ${s.level}` : s.name, value: on && relevant ? 1 : 0, detail: `${s.text}${on ? (relevant ? '' : ' — different element') : scope === 'specific' ? ' — only for certain attacks' : ' — condition off'}` })
        if (!on || !relevant) continue
        for (const k of Object.keys(e) as (keyof SkillEffect)[]) {
          if (k === 'critDamage') sum.critDamage = Math.max(sum.critDamage, e.critDamage!)
          else if (k === 'woundAffinity') { if (input.wounded === true) sum.affinity += e.woundAffinity! }
          else sum[k] += e[k]!
        }
      }
      const gear = slots.map((s) => ctx.equipped[s.id]).filter((i): i is GameItem => !!i)
      if (gear.length) {
        metrics.defense = gear.reduce((n, i) => n + (i.stats.defense ?? 0), 0) + sum.defense
        for (const e of ELEMENTS) metrics[`res_${e}`] = gear.reduce((n, i) => n + (i.stats[`res_${e}`] ?? 0), 0)
      }
      metrics.wasted = active.reduce((n, s) => n + s.wasted, 0)
      metrics.skill_levels = active.reduce((n, s) => n + s.level, 0)
      if (!weapon) return { metrics, steps }
      const bars = d<Record<Colour, number>[] | null>(weapon, 'sharpness')
      const bar = bars?.[Math.min(bars.length - 1, Math.floor(sum.sharpness / 10))]
      let colour: Colour | null = null
      if (bar) {
        const best = [...COLOURS].reverse().find((c) => bar[c] > 0) ?? 'red'
        const wanted = String(input.sharpness)
        colour = wanted === 'best' || !(bar[wanted as Colour] > 0) ? best : (wanted as Colour)
      }
      const sharpRaw = colour ? rules.sharpnessRaw[colour] : 1, sharpEl = colour ? rules.sharpnessElement[colour] : 1
      const raw = (weapon.stats.raw ?? 0) * (1 + sum.attackPct / 100) + sum.attack
      const affinity = Math.max(-1, Math.min(1, ((weapon.stats.affinity ?? 0) + sum.affinity) / 100))
      const crit = 1 + affinity * (affinity < 0 ? 0.25 : sum.critDamage / 100)
      // Hidden element needs a skill this does not model.
      const el = element && !element.hidden && element.kind !== 'status' && (ELEMENTS as readonly string[]).includes(element.type) ? (element.damage / shown) * (1 + sum.elementPct / 100) + sum.element / shown : 0
      metrics.true_raw = raw; metrics.affinity = affinity; metrics.efr = raw * sharpRaw * crit; metrics.element = el * sharpEl
      metrics.expected_hit = (metrics.efr * Number(input.motion_value) * Number(input.hitzone_raw)) / 10_000 + (metrics.element * Number(input.hitzone_element)) / 100
      steps.push({ label: 'Raw after skills', value: raw }, { label: colour ? `Sharpness (${colour})` : 'No sharpness (ranged)', value: sharpRaw, format: 'multiplier' }, { label: 'Critical factor', value: crit, format: 'multiplier' }, { label: 'Effective raw', value: metrics.efr })
      return { metrics, steps }
    },
  }
  return adapter
}

/** Turns one spec into a complete build. Every choice is made by the engine, and every slot keeps the reason it was filled. */
import { contributions } from '../../src/core/analysis'
import { completeBuild, type FillStage } from '../../src/core/complete'
import { contextFrom, defaultConfig, evaluate, evaluateContext, indexItems } from '../../src/core/engine'
import { optimize } from '../../src/core/optimizer'
import type { BuildConfig, GameAdapter, GameDataset, GameItem } from '../../src/core/types'
import { getAdapter } from '../../src/games/registry'
import { GAMES } from './games'
import { load, MODS, range, type Spec } from './specs'

const FREE = 'No number in the data separates the options, so this is the first by name. Choose what you like'
const datasets = new Map<string, GameDataset>()
export const datasetOf = (game: string) => { if (!datasets.has(game)) datasets.set(game, load(game)); return datasets.get(game)! }

export interface Work { spec: Spec; adapter: GameAdapter; items: GameItem[]; all: GameItem[]; aux: Record<string, unknown>; label: string }
export interface Plan {
  /** Inputs every build of this game starts from. */
  inputs?: BuildConfig['inputs']
  /** Items no build of this game may use. */
  leaveOut?: (i: GameItem) => boolean
  /** Throws when a spec asks for something the data does not have. */
  check?: (spec: Spec, index: Map<string, GameItem>) => void
  /** False when the search found nothing worth recommending. */
  worthwhile?: (found: BuildConfig) => boolean
  /** Stages that run before the main search, for slots that change what it may do. */
  first?: (w: Work) => FillStage[]
  /** Replaces the plain search when the game needs more than one pass. */
  search?: (w: Work, start: BuildConfig) => { config: BuildConfig; evaluations: number; exhaustive: boolean }
  /** Improves the found build without lowering its goal. */
  polish?: (w: Work, found: BuildConfig) => { config: BuildConfig; reasons: Record<string, string> }
  stages: (w: Work) => FillStage[]
  /** Fills slots that must be weighed against each other, after the stages. */
  together?: (w: Work, config: BuildConfig) => { config: BuildConfig; reasons: Record<string, string> }
  /** Runs after every slot is full. May only change inputs. */
  finish?: (w: Work, config: BuildConfig) => BuildConfig
  steps: string[]
}
export const goal = (w: Work, slots: string[]): FillStage => ({ objective: w.spec.objective, slots, why: `Raises the goal of this build: ${w.label}` })

/* ---------- Warframe: the frame does not depend on the weapon, so it is worked out once for each item pool ---------- */
const FRAME = ['warframe', ...range('frame-mod-', 8), 'frame-exilus', 'frame-arcane-1', 'frame-arcane-2']
const toughest = new Map<Spec['pool'], Record<string, string | null>>()
function toughestFrame(w: Work): Record<string, string | null> {
  const known = toughest.get(w.spec.pool)
  if (known) return known
  const index = indexItems(w.all), base = defaultConfig(w.adapter), ehp = (c: BuildConfig) => evaluateContext(w.adapter, contextFrom(c, index, w.aux)).result.metrics.ehp ?? 0
  const bare = (id: string): BuildConfig => ({ ...base, slots: { ...base.slots, warframe: id } })
  let best: { config: BuildConfig; score: number } | undefined
  for (const f of w.items.filter((i) => i.kind === 'warframe')) {
    const start = bare(f.id), from = ehp(start)
    // Only mods that raise this frame's effective health on their own can matter to the search.
    const pool = w.items.filter((i) => (i.kind === 'frame-mod' && ehp({ ...start, slots: { ...start.slots, 'frame-mod-1': i.id } }) > from) || (i.kind === 'frame-arcane' && ehp({ ...start, slots: { ...start.slots, 'frame-arcane-1': i.id } }) > from))
    const r = optimize(w.adapter, start, [f, ...pool], w.aux, { objective: 'ehp', slots: FRAME.slice(1) })
    if (r.feasible && r.score != null && (!best || r.score > best.score + 1e-9)) best = { config: r.config, score: r.score }
  }
  const frame = Object.fromEntries(FRAME.map((s) => [s, best!.config.slots[s] ?? null]))
  toughest.set(w.spec.pool, frame)
  return frame
}
function withFrame(w: Work, found: BuildConfig) {
  const frame = toughestFrame(w), slots = FRAME.filter((id) => frame[id])
  return { config: { ...found, slots: { ...found.slots, ...frame } }, reasons: Object.fromEntries(slots.map((id) => [id, id === 'warframe' ? 'The Warframe with the highest effective health once modded' : 'Raises effective health'])) }
}

/* ---------- Genshin: main stats and substats depend on each other, so search and allocation take turns ---------- */
const CIRCLETS = ['circlet-crit-rate', 'circlet-crit-dmg', null]
function artifacts(w: Work, start: BuildConfig) {
  let best: { config: BuildConfig; score: number } | undefined, evaluations = 0
  const rest = w.spec.slots!.filter((s) => s !== 'circlet'), index = indexItems(w.items)
  for (const circlet of CIRCLETS) {
    let config: BuildConfig = { ...start, slots: { ...start.slots, circlet }, inputs: { ...start.inputs, rolls_crit_rate: 8, rolls_crit_dmg: 8, rolls_atk_pct: 4 } }, score = -Infinity
    for (let round = 0; round < 6; round++) {
      const picked = optimize(w.adapter, config, w.items, w.aux, { objective: w.spec.objective, slots: circlet ? rest : [...rest, 'circlet'], maxEvaluations: 40_000 })
      // New main stats may lower a limit. Move what no longer fits before placing the rolls again.
      const inputs = { ...picked.config.inputs }, plan = w.adapter.allocation!(contextFrom(picked.config, index, w.aux))!
      let extra = 0
      for (const i of plan.inputs) { const over = Math.max(0, Number(inputs[i.id]) - i.max); inputs[i.id] = Number(inputs[i.id]) - over; extra += over }
      for (const i of plan.inputs) { const add = Math.min(extra, i.max - Number(inputs[i.id])); inputs[i.id] = Number(inputs[i.id]) + add; extra -= add }
      const placed = optimize(w.adapter, { ...picked.config, inputs }, w.items, w.aux, { objective: w.spec.objective, slots: [], allocate: true })
      evaluations += picked.evaluations + placed.evaluations
      if (!placed.feasible || placed.score == null || placed.score <= score + 1e-9) break
      score = placed.score; config = placed.config
      if (!best || score > best.score + 1e-9) best = { config, score }
    }
  }
  return { config: best?.config ?? start, evaluations, exhaustive: false }
}

const ARMOUR = ['head', 'chest', 'gloves', 'waist', 'legs'], LIGHT = [{ metric: 'load', max: 0.6999 }]
const TALISMANS = range('talisman-', 4), ER_ARMOUR = ['head', 'chest', 'arms', 'legs'], FRAGMENTS = range('fragment-', 5)
const WHY_ARMOUR = 'Highest effective HP with equip load under 70%, so rolls stay normal'
/** Four armour pieces and the last talisman share one weight limit. Every combination of rounded weights is covered, so the armour is the best there is. */
function dress(w: Work, config: BuildConfig) {
  const index = indexItems(w.all), at = (c: BuildConfig) => evaluateContext(w.adapter, contextFrom(c, index, w.aux)), floor = at(config).result.metrics[w.spec.objective]!
  const last = TALISMANS.find((t) => !config.slots[t]), slot = w.adapter.slots.find((s) => s.id === last)
  const talismans = slot ? w.all.filter((i) => i.kind === 'talisman' && w.adapter.accepts!(contextFrom(config, index, w.aux), slot, i)) : []
  // Pieces with an effect of their own are left out: their value is not only negation.
  const pieces = ER_ARMOUR.map((kind) => w.all.filter((i) => i.kind === kind && !Object.keys(i.data!.passive as object).length).map((i) => ({ id: i.id, weight: Math.round((i.stats.weight ?? 0) * 10), gain: -Math.log((i.data!.taken as { physical: number }).physical) })))
  const most = 2000, table: { gain: number; ids: string[] }[][] = [[{ gain: 0, ids: [] }]]
  for (const list of pieces) {
    const before = table.at(-1)!, after: typeof before = []
    before.forEach((b, weight) => { for (const p of list) { const t = weight + p.weight; if (t <= most && b.gain + p.gain > (after[t]?.gain ?? -1)) after[t] = { gain: b.gain + p.gain, ids: [...b.ids, p.id] } } })
    table.push(after)
  }
  const suits = table.at(-1)!
  let best: { config: BuildConfig; ehp: number } | undefined
  for (const t of talismans.length ? talismans : [null]) {
    const base = t ? { ...config, slots: { ...config.slots, [last!]: t.id } } : config, m = at(base).result.metrics
    if (m[w.spec.objective]! < floor - 1e-9) continue
    const room = Math.ceil((0.7 * m.max_load! - m.weight!) * 10 - 1e-6) - 1
    let suit: { gain: number; ids: string[] } | undefined
    suits.forEach((x, weight) => { if (weight <= room && x.gain > (suit?.gain ?? -1)) suit = x })
    if (!suit) continue
    const next = { ...base, slots: { ...base.slots, ...Object.fromEntries(ER_ARMOUR.map((k, i) => [k, suit!.ids[i]!])) } }, e = at(next)
    if (!e.issues.some((i) => i.level === 'error') && e.result.metrics.ehp! > (best?.ehp ?? 0) + 1e-9) best = { config: next, ehp: e.result.metrics.ehp! }
  }
  return best ? { config: best.config, reasons: Object.fromEntries([...ER_ARMOUR, ...(last ? [last] : [])].map((s) => [s, WHY_ARMOUR])) } : { config, reasons: {} }
}

const monsterHunter: Plan = {
  polish: (w, found) => {
    const floor = evaluate(w.adapter, found, w.all, w.aux).result.metrics[w.spec.objective]!
    const r = optimize(w.adapter, found, w.items, w.aux, { objective: 'defense', slots: ARMOUR, limits: [{ metric: w.spec.objective, min: floor }], maxEvaluations: 40_000 })
    const config = r.feasible ? r.config : found
    return { config, reasons: Object.fromEntries(ARMOUR.filter((s) => config.slots[s] && config.slots[s] !== found.slots[s]).map((s) => [s, `Highest defence among pieces that keep the same ${w.label.toLowerCase()}`])) }
  },
  stages: (w) => {
    const rest = w.spec.slots!.filter((s) => s !== 'weapon' && !ARMOUR.includes(s))
    return [
      goal(w, rest),
      { objective: w.spec.objective, slots: rest, inputs: { conditional: true, weak_point: true }, why: `Raises ${w.label.toLowerCase()} on weak points or while its condition holds` },
      { objective: 'defense', slots: rest, why: 'Raises defence' },
      { objective: 'skill_levels', slots: rest, why: 'Adds skill levels that are not wasted, although the goal does not count them' },
    ]
  },
  steps: ['Armour that does not change the goal was chosen by defence.'],
}

/** Most games need no special order: more of the goal, then whatever else the game can measure. */
function planOf(game: string): Plan {
  const own = PLANS[game], g = GAMES[game]
  if (own) return own
  if (!g) throw new Error(`${game} has no plan`)
  return { stages: (w) => { const every = w.adapter.slots.map((s) => s.id); return [goal(w, every), ...(g.fill ?? []).map(([objective, why]) => ({ objective, slots: every, why }))] }, steps: [], ...g.plan }
}
const PLANS: Record<string, Plan> = {
  warframe: {
    polish: withFrame,
    first: () => [{ objective: 'stance_capacity', slots: ['stance'], why: 'A stance of the matching polarity gives the most mod capacity' }],
    stages: (w) => [
      goal(w, ['aura', 'exilus', 'weapon-arcane']),
      { objective: w.spec.objective, slots: [...MODS, 'exilus', 'weapon-arcane'], inputs: { conditional: true }, why: `Raises ${w.label.toLowerCase()} while its condition holds` },
      { objective: 'recoil', slots: ['exilus', ...MODS], why: 'Lowers recoil' },
      { objective: 'ehp', slots: ['aura', ...FRAME.slice(1)], why: 'Raises effective health' },
      { objective: 'ehp', slots: FRAME.slice(1), inputs: { conditional: true }, why: 'Raises effective health while its condition holds' },
      { objective: 'sprint', slots: ['frame-exilus', ...range('frame-mod-', 8)], why: 'Raises sprint speed' },
    ],
    steps: ['The Warframe, its mods and its aura were chosen by effective health, except an aura that raises the damage of the weapon.'],
  },
  'monster-hunter-world': monsterHunter, 'monster-hunter-wilds': monsterHunter,
  'genshin-impact': {
    search: artifacts, stages: () => [], inputs: { rolls_fixed: 2, set_conditions: 'self' },
    // The main stats in the data are those of 5-star pieces.
    leaveOut: (i) => i.kind === 'artifact-set' && i.rarity !== '5',
    check: (spec, index) => {
      const hits = index.get(spec.equip.character!)!.data!.hits as { id: string }[]
      if (!hits.some((h) => h.id === spec.inputs?.talent)) throw new Error(`${spec.slug}: ${String(spec.inputs?.talent)} is not a hit of this character`)
    },
    steps: ['Artifacts are 5-star, at level 20, with 2 average rolls in every substat and 20 more placed by the search.', 'Four-piece effects count when attacking or using a skill or burst is enough to trigger them.'],
  },
  'elden-ring': {
    stages: (w) => {
      const caster = w.spec.objective === 'spell_scaling'
      return [
        ...(caster ? [{ objective: 'spell_power', slots: TALISMANS.slice(0, 3), why: 'Raises spell scaling, by attributes or by the school of the spell' }] : [goal(w, TALISMANS.slice(0, 2))]),
        { objective: 'skill_hit', slots: ['ash'], why: 'The ash of war with the strongest single hit on this weapon' },
        { objective: 'skill_hit', slots: TALISMANS.slice(0, 3), why: 'Raises the damage of the ash of war' },
        // One talisman is left for "together"; the others that found no use so far go to staying alive.
        { objective: 'ehp', slots: TALISMANS.slice(0, 3), why: 'Raises effective HP' },
      ]
    },
    together: dress,
    finish: (w, config) => {
      // Talismans add attributes, so the best split of points may have moved.
      const r = optimize(w.adapter, config, w.all, w.aux, { objective: w.spec.objective, slots: [], allocate: true, limits: [...(w.spec.limits ?? []), ...LIGHT] })
      return r.feasible ? r.config : config
    },
    steps: ['Attribute points were placed again after the talismans were chosen.'],
  },
  'destiny-2': {
    // A build exists to raise a stat with fragments. Without one there is nothing to recommend.
    worthwhile: (found) => FRAGMENTS.some((f) => found.slots[f]),
    stages: (w) => {
      const focus = w.spec.objective.replace('stat_', ''), all = w.adapter.slots.map((s) => s.id)
      return [
        goal(w, range('stat-mod-', 5)),
        { objective: 'fragment_slots', slots: ['aspect-1', 'aspect-2'], why: 'The aspects with the most fragment slots' },
        { objective: 'stat_total', slots: FRAGMENTS, why: 'Raises total stats' },
        ...all.map((s) => ({ objective: 'focus_matches', slots: [s], inputs: { focus }, why: `Its text mentions ${focus === 'super' ? 'your super' : `your ${focus}`}. How strong the effect is was not measured` })),
      ]
    },
    steps: ['Abilities and exotics have no numbers to compare, so they were chosen by what their text mentions, then by name.'],
  },
}

/** "Decoration 4, Decoration 5, Decoration 6" -> "Decoration 4–6". */
export function slotList(labels: string[]): string {
  const out: { name: string; from: number | null; to: number | null }[] = []
  for (const l of labels) {
    const m = /^(.*?) (\d+)$/.exec(l), last = out.at(-1)
    if (m && last && last.name === m[1] && last.to === Number(m[2]) - 1) last.to = Number(m[2])
    else out.push(m ? { name: m[1]!, from: Number(m[2]), to: Number(m[2]) } : { name: l, from: null, to: null })
  }
  return out.map((o) => (o.from == null ? o.name : o.from === o.to ? `${o.name} ${o.from}` : `${o.name} ${o.from}–${o.to}`)).join(', ')
}

export interface Derived { build?: Record<string, unknown>; skipped?: string; log: string }
export function derive(s: Spec): Derived {
  const d = datasetOf(s.game), adapter = getAdapter(s.game)!, plan = planOf(s.game), index = indexItems(d.items), key = `${s.game}/${s.slug}`, t = Date.now()
  for (const id of Object.values(s.equip)) if (!index.has(id)) throw new Error(`${key}: ${id} is not in the data`)
  plan.check?.(s, index)
  const base = defaultConfig(adapter), chosen = Object.values(s.equip)
  let start: BuildConfig = { slots: { ...base.slots, ...s.equip }, inputs: { ...base.inputs, ...plan.inputs, ...s.inputs } }
  const items = d.items.filter((i) => chosen.includes(i.id) || ((s.pool?.(i) ?? true) && !plan.leaveOut?.(i)))
  const metric = adapter.metrics.find((m) => m.id === s.objective)!, w: Work = { spec: s, adapter, items, all: d.items, aux: d.aux, label: metric.label }
  if (s.slots?.includes('weapon') && !start.slots.weapon) {
    const slot = adapter.slots.find((x) => x.id === 'weapon')!, fits = items.filter((i) => i.kind === 'weapon' && (adapter.accepts?.(contextFrom(start, index, d.aux), slot, i) ?? true))
    if (!fits.length) return { skipped: key, log: '' }
    start.slots.weapon = fits.sort((a, b) => (b.stats.raw ?? b.stats.base_atk ?? 0) - (a.stats.raw ?? a.stats.base_atk ?? 0))[0]!.id
  }
  const everySlot = adapter.slots.map((x) => x.id), reasons: Record<string, string> = {}
  const fill = (c: BuildConfig, stages: FillStage[], slots: string[]) => {
    const r = completeBuild(adapter, c, items, d.aux, { keep: s.objective, slots, stages, last: FREE, maxEvaluations: 40_000 })
    Object.assign(reasons, r.reasons)
    return r.config
  }
  if (plan.first) start = fill(start, plan.first(w), [])
  const found = plan.search?.(w, start) ?? optimize(adapter, start, items, d.aux, { objective: s.objective, slots: s.slots ?? [], allocate: s.allocate, limits: s.limits, maxEvaluations: 80_000 })
  let config = found.config
  const scoreOf = (c: BuildConfig) => { const e = evaluate(adapter, c, d.items, d.aux); return { error: e.issues.find((i) => i.level === 'error'), value: e.result.metrics[s.objective] ?? null } }
  const main = scoreOf(config)
  if (s.bulk && (main.error || !main.value)) return { skipped: key, log: '' }
  if (main.error || main.value == null) throw new Error(`${key}: ${main.error?.message ?? 'no score'}`)
  // Drop anything that adds nothing, so its slot can be filled for a reason that can be stated.
  if (s.slots) for (const c of contributions(adapter, config, index, d.aux, s.objective)) if (c.loss <= 1e-9 && s.slots.includes(c.slot)) {
    const next = { ...config, slots: { ...config.slots, [c.slot]: null } }, e = scoreOf(next)
    if (!e.error && Math.abs((e.value ?? 0) - main.value) < 1e-9) config = next
  }
  if (plan.worthwhile?.(config) === false) return { skipped: key, log: '' }
  for (const slot of s.slots ?? []) if (config.slots[slot]) reasons[slot] = `Raises the goal of this build: ${metric.label}`
  if (plan.polish) { const p = plan.polish(w, config); config = p.config; Object.assign(reasons, p.reasons) }
  config = fill(config, plan.stages(w), [])
  if (plan.together) { const p = plan.together(w, config); config = p.config; Object.assign(reasons, p.reasons) }
  config = fill(config, [], everySlot)
  if (plan.finish) config = plan.finish(w, config)
  const { issues, result } = evaluate(adapter, config, d.items, d.aux), error = issues.find((i) => i.level === 'error'), score = result.metrics[s.objective]!
  if (error || score < main.value - 1e-6) throw new Error(`${key}: ${error?.message ?? `the goal fell from ${main.value} to ${score}`}`)

  const why = new Map<string, string[]>()
  for (const slot of adapter.slots) { const r = config.slots[slot.id] && reasons[slot.id]; if (r) why.set(r, [...(why.get(r) ?? []), slot.label]) }
  const choices = [...why].map(([r, slots]) => `- ${slotList(slots)}: ${r[0]!.toLowerCase()}${r.slice(1)}.`).join('\n')
  const build = {
    game: s.game, slug: s.slug, title: s.title, category: s.category, difficulty: s.difficulty, summary: s.summary, config, metrics: result.metrics,
    guide: `## When to use it\n${s.when}\n\n## When to avoid it\n${s.avoid}\n\n## Adapting it\n${s.adapt}\n\n## How each slot was chosen\n${choices}`,
    method: { dataset: d.version, adapter: adapter.adapterVersion, objective: s.objective, exhaustive: found.exhaustive, evaluations: found.evaluations,
      steps: [s.pool ? 'The search was limited to part of the item list; see the summary.' : 'All items in the dataset were candidates.', ...plan.steps, 'Slots that do not affect the goal were filled for the reasons listed in the guide.'] },
  }
  return { build, log: `${key}: ${metric.label} ${main.value.toFixed(2)} -> ${score.toFixed(2)} | ${Date.now() - t}ms | ${adapter.slots.filter((x) => config.slots[x.id]).map((x) => index.get(config.slots[x.id]!)!.name).join(', ')}` }
}

import type { CalcContext, GameAdapter, GameItem, Issue } from '@/core/types'
import { FOUR_PIECE, type HitClass, type SetEffect } from './shared/genshin-sets'

interface Hit { id: string; label: string; group: string; stat: 'atk' | 'hp' | 'def' | 'em'; times: number; values: number[] }
const hits = (c: GameItem | undefined) => (c?.data?.hits as Hit[] | undefined) ?? []
/** Bursts whose talent text says "deals Physical DMG". */
const PHYSICAL_BURSTS: Record<string, RegExp> = { eula: /Lightfall|Per Stack/i, xinyan: /Skill DMG/i }
/** The source does not label hits, so this follows the game's general rule. The reader can override it. */
function damageType(c: GameItem | undefined, hit: Hit | undefined, choice: unknown): string {
  const element = String(c?.data?.element ?? '')
  if (choice === 'physical' || choice === 'element' || !hit) return choice === 'physical' ? 'physical' : element
  const weaponHit = hit.group === 'Normal' && c?.data?.weapon !== 'Catalyst' && /\d-Hit|Charged Attack|Plunge|Slash|Mid-Air|Aimed Shot$/i.test(hit.label) && !/Blade Roller|Fully-Charged/i.test(hit.label)
  return weaponHit || /Physical/i.test(hit.label) || (hit.group === 'Burst' && PHYSICAL_BURSTS[c!.id]?.test(hit.label)) ? 'physical' : element
}
const chosen = (ctx: CalcContext) => { const list = hits(ctx.equipped.character); return list.find((h) => h.id === ctx.config.inputs.talent) ?? list[0] }
const REACTIONS: Record<string, number> = { none: 0, amp15: 1.5, amp20: 2 }
const BONUS: [RegExp, string][] = [[/^ATK \+(\d+(?:\.\d+)?)%/i, 'atk_pct'], [/^HP \+(\d+(?:\.\d+)?)%/i, 'hp_pct'], [/^DEF \+(\d+(?:\.\d+)?)%/i, 'def_pct'], [/^CRIT Rate \+(\d+(?:\.\d+)?)%/i, 'crit_rate'], [/^CRIT DMG \+(\d+(?:\.\d+)?)%/i, 'crit_dmg'], [/^Energy Recharge \+(\d+)%/i, 'er'], [/^(?:Healing Bonus|Character Healing Effectiveness) \+(\d+)%/i, 'healing']]

/** What kind of attack a hit is, for bonuses that name one. Null when its label does not say. */
function hitClass(hit: Hit | undefined): HitClass | null {
  if (!hit) return null
  if (hit.group !== 'Normal') return hit.group === 'Burst' ? 'burst' : 'skill'
  if (/Plunge/i.test(hit.label)) return 'plunge'
  if (/Charged Attack|Aimed Shot|Frostflake|Wreath Arrow|Clusterbloom|Windsunder|Kesagiri|Saichimonji/i.test(hit.label)) return 'charged'
  return /\d-Hit|Normal Attack/i.test(hit.label) ? 'normal' : null
}
const NAMED: [RegExp, HitClass[]][] = [[/Normal and Charged Attack DMG/i, ['normal', 'charged']], [/Plunging Attack DMG/i, ['plunge']], [/Elemental Skill DMG/i, ['skill']], [/Elemental Burst DMG/i, ['burst']]]
type Sum = Record<string, number>

function twoPiece(set: GameItem, type: string, cls: HitClass | null): Sum {
  const t = String(set.data?.two ?? ''), number = Number(/(\d+(?:\.\d+)?)%/.exec(t)?.[1] ?? 0)
  for (const [re, id] of BONUS) { const m = re.exec(t); if (m) return { [id]: Number(m[1]) } }
  const flat = /^(Max HP|DEF) increased by ([\d,]+)\.?$/i.exec(t)
  if (flat) return { [flat[1] === 'DEF' ? 'flat_def' : 'flat_hp']: Number(flat[2]!.replace(/,/g, '')) }
  const em = /Elemental Mastery (?:is )?(?:increased by |by |\+)(\d+)/i.exec(t)
  if (em) return { em: Number(em[1]) }
  const named = NAMED.find(([re]) => re.test(t))
  if (named) return cls && named[1].includes(cls) ? { dmg: number } : {}
  return /(Physical|Pyro|Hydro|Electro|Cryo|Anemo|Geo|Dendro) DMG/i.exec(t)?.[1]!.toLowerCase() === type ? { dmg: number } : {}
}
const applies = (e: SetEffect, i: CalcContext['config']['inputs'], type: string, cls: HitClass | null, weapon: unknown) =>
  (e.when === 'always' || i.set_conditions === 'all' || (i.set_conditions === 'self' && (e.when === 'self' || (!!e.own && e.own === type))))
  && (!e.hits || (!!cls && e.hits.includes(cls))) && (!e.weapons || e.weapons.includes(String(weapon)))
  && (!e.element || (e.element === 'elemental' ? type !== 'physical' : e.element === type))

const PIECES = ['sands', 'goblet', 'circlet'], ROLLS = ['crit_rate', 'crit_dmg', 'atk_pct', 'hp_pct', 'def_pct', 'em', 'er']
const setsOf = (ctx: CalcContext) => { const { 'set-1': x, 'set-2': y } = ctx.equipped; return { pairs: x && y && x.id === y.id ? [x] : [x, y].filter((s): s is GameItem => !!s), four: x && y && x.id === y.id ? x : undefined } }

function totals(ctx: CalcContext) {
  const { character: c, weapon: w } = ctx.equipped, i = ctx.config.inputs, hit = chosen(ctx), type = damageType(c, hit, i.damage_type), cls = hitClass(hit)
  const { pairs, four } = setsOf(ctx), sum: Sum = {}, add = (s: Sum | undefined, times = 1) => { for (const k in s) sum[k] = (sum[k] ?? 0) + s[k]! * times }
  add(c?.stats); add(w?.stats)
  for (const p of PIECES) add(ctx.equipped[p]?.stats)
  for (const s of pairs) add(twoPiece(s, type, cls))
  const effects = four ? (FOUR_PIECE[four.id] ?? []).filter((e) => applies(e, i, type, cls, c?.data?.weapon)) : []
  for (const e of effects) if (e.stat !== 'dmg_from_er') add({ [e.stat]: e.value })
  const rolls = (ctx.aux.rolls ?? {}) as Sum
  add(rolls, Number(i.rolls_fixed ?? 0))
  for (const k of ROLLS) add({ [k]: rolls[k] ?? 0 }, Number(i[`rolls_${k}`] ?? 0))
  const pick = (k: string) => sum[k] ?? 0, n = (k: string) => Number(i[k]), er = 100 + pick('er')
  for (const e of effects) if (e.stat === 'dmg_from_er') add({ dmg: Math.min(75, (er * e.value) / 100) })
  return {
    type, er: er / 100, shred: pick('res_shred'), reaction: pick('reaction') / 100,
    atk: ((c?.stats.atk ?? 0) + (w?.stats.base_atk ?? 0)) * (1 + (pick('atk_pct') + n('atk_pct')) / 100) + pick('flat_atk') + n('flat_atk'),
    hp: (c?.stats.hp ?? 0) * (1 + (pick('hp_pct') + n('hp_pct')) / 100) + pick('flat_hp') + n('flat_hp'),
    def: (c?.stats.def ?? 0) * (1 + (pick('def_pct') + n('def_pct')) / 100) + pick('flat_def'),
    em: pick('em') + n('em'), critRate: Math.max(0, Math.min(1, (5 + pick('crit_rate') + n('crit_rate')) / 100)), critDmg: (50 + pick('crit_dmg') + n('crit_dmg')) / 100,
    dmg: (pick(`dmg_${type}`) + pick('dmg') + n('dmg_bonus')) / 100,
  }
}

export const genshinImpact: GameAdapter = {
  slug: 'genshin-impact', adapterVersion: '2.0.0',
  slots: [
    { id: 'character', label: 'Character', kinds: ['character'], group: 'Character', required: true },
    { id: 'weapon', label: 'Weapon', kinds: ['weapon'], group: 'Character', required: true },
    { id: 'set-1', label: 'Artifact set', kinds: ['artifact-set'], group: 'Artifacts' },
    { id: 'set-2', label: 'Second pair (same set for four pieces)', kinds: ['artifact-set'], group: 'Artifacts' },
    { id: 'sands', label: 'Sands main stat', kinds: ['sands'], group: 'Artifacts' }, { id: 'goblet', label: 'Goblet main stat', kinds: ['goblet'], group: 'Artifacts' }, { id: 'circlet', label: 'Circlet main stat', kinds: ['circlet'], group: 'Artifacts' },
  ],
  inputs: [
    { id: 'talent', label: 'Hit', group: 'conditions', type: 'select', default: '', options: (ctx) => hits(ctx.equipped.character).map((h) => ({ value: h.id, label: h.label })) },
    { id: 'damage_type', label: 'Damage type', group: 'conditions', type: 'select', default: 'auto', options: [{ value: 'auto', label: 'Usual for this hit' }, { value: 'element', label: 'The character’s element (infused)' }, { value: 'physical', label: 'Physical' }], help: 'Normal, charged and plunging attacks are physical unless the character uses a catalyst or is infused.' },
    { id: 'talent_level', label: 'Talent level', group: 'conditions', type: 'number', default: 10, min: 1, max: 15 },
    { id: 'reaction', label: 'Amplifying reaction', group: 'conditions', type: 'select', default: 'none', options: [{ value: 'none', label: 'None' }, { value: 'amp15', label: '1.5× (Pyro on Hydro, Cryo on Pyro)' }, { value: 'amp20', label: '2× (Hydro on Pyro, Pyro on Cryo)' }] },
    { id: 'set_conditions', label: 'Four-piece set effects', group: 'conditions', type: 'select', default: 'none', options: [{ value: 'none', label: 'Only what is always active' }, { value: 'self', label: 'Also what attacking or using a skill or burst triggers' }, { value: 'all', label: 'All conditions met, at full stacks' }] },
    { id: 'flat_atk', label: 'Artifact flat ATK', group: 'attributes', type: 'number', default: 311, min: 0, max: 2000 },
    { id: 'atk_pct', label: 'Extra ATK', group: 'attributes', type: 'number', default: 0, min: 0, max: 400, step: 0.1, unit: '%' },
    { id: 'flat_hp', label: 'Artifact flat HP', group: 'attributes', type: 'number', default: 4780, min: 0, max: 20000 },
    { id: 'hp_pct', label: 'Extra HP', group: 'attributes', type: 'number', default: 0, min: 0, max: 400, step: 0.1, unit: '%' },
    { id: 'def_pct', label: 'Extra DEF', group: 'attributes', type: 'number', default: 0, min: 0, max: 400, step: 0.1, unit: '%' },
    { id: 'crit_rate', label: 'Extra CRIT Rate', group: 'attributes', type: 'number', default: 0, min: 0, max: 100, step: 0.1, unit: '%' },
    { id: 'crit_dmg', label: 'Extra CRIT DMG', group: 'attributes', type: 'number', default: 0, min: 0, max: 400, step: 0.1, unit: '%' },
    { id: 'em', label: 'Extra Elemental Mastery', group: 'attributes', type: 'number', default: 0, min: 0, max: 1500 },
    { id: 'dmg_bonus', label: 'Other DMG bonus', group: 'attributes', type: 'number', default: 0, min: 0, max: 500, step: 0.1, unit: '%', help: 'Passives and team buffs.' },
    ...([['crit_rate', 'CRIT Rate'], ['crit_dmg', 'CRIT DMG'], ['atk_pct', 'ATK%'], ['hp_pct', 'HP%'], ['def_pct', 'DEF%'], ['em', 'Elemental Mastery'], ['er', 'Energy Recharge']] as const).map(([id, name]) => ({ id: `rolls_${id}`, label: `Substat rolls: ${name}`, group: 'attributes' as const, type: 'number' as const, default: 0, min: 0, max: 60, step: 1 })),
    { id: 'rolls_fixed', label: 'Substat rolls in every stat', group: 'attributes', type: 'number', default: 0, min: 0, max: 5, step: 1, help: 'Each roll counts as the average of its four possible values. The KQM standard is 2 here plus 20 rolls to place.' },
    { id: 'character_level', label: 'Your level', group: 'target', type: 'number', default: 90, min: 1, max: 100, help: 'Used for the defence term only; base stats are for level 90.' },
    { id: 'enemy_level', label: 'Enemy level', group: 'target', type: 'number', default: 90, min: 1, max: 200 },
    { id: 'enemy_res', label: 'Enemy resistance', group: 'target', type: 'number', default: 10, min: -100, max: 300, unit: '%' },
    { id: 'res_shred', label: 'Resistance reduction', group: 'target', type: 'number', default: 0, min: 0, max: 200, unit: '%' },
    { id: 'def_reduction', label: 'Defence reduction', group: 'target', type: 'number', default: 0, min: 0, max: 90, unit: '%' },
  ],
  metrics: [
    { id: 'average', label: 'Average hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'damage' },
    { id: 'non_crit', label: 'Hit without a crit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', digits: 0, formula: 'damage' },
    { id: 'crit', label: 'Critical hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'community', objective: true, digits: 0, formula: 'damage' },
    { id: 'atk', label: 'Total ATK', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0 },
    { id: 'crit_rate', label: 'CRIT Rate', format: 'percent', group: 'offence', higherIsBetter: true, provenance: 'calculated' },
    { id: 'crit_dmg', label: 'CRIT DMG', format: 'percent', group: 'offence', higherIsBetter: true, provenance: 'calculated' },
    { id: 'em', label: 'Elemental Mastery', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', digits: 0 },
    { id: 'er', label: 'Energy Recharge', format: 'percent', group: 'utility', higherIsBetter: true, provenance: 'calculated', objective: true },
    { id: 'hp', label: 'Max HP', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0 },
    { id: 'def', label: 'DEF', format: 'number', group: 'defence', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0 },
  ],
  formulas: [{
    id: 'damage', name: 'Talent damage', expression: 'DMG = Stat × Talent% × (1 + Bonus%) × DEF × RES × Reaction × (1 + CritRate × CritDMG)', provenance: 'community', sourceUrl: 'https://library.keqingmains.com/combat-mechanics/damage/damage-formula',
    variables: [{ symbol: 'Stat', meaning: 'ATK, HP, DEF or EM, depending on the talent' }, { symbol: 'DEF', meaning: '(Level + 100) ÷ ((Level + 100) + (Enemy + 100) × (1 − Reduction))' }, { symbol: 'RES', meaning: 'Below 0%: 1 − RES ÷ 2. From 0 to 75%: 1 − RES. Above: 1 ÷ (1 + 4 × RES)' }, { symbol: 'Reaction', meaning: '1.5 or 2, × (1 + 2.78 × EM ÷ (EM + 1400) + set bonus)' }],
  }],
  categories: [{ id: 'main-dps', label: 'Main DPS' }, { id: 'sub-dps', label: 'Sub-DPS' }, { id: 'support', label: 'Support' }, { id: 'healer', label: 'Healer' }, { id: 'free-to-play', label: 'Low investment' }],
  kinds: { character: 'Characters', weapon: 'Weapons', 'artifact-set': 'Artifact sets', sands: 'Sands', goblet: 'Goblets', circlet: 'Circlets' },
  statLabels: { hp: 'Base HP', atk: 'Base ATK', def: 'Base DEF', base_atk: 'Base ATK', crit_rate: 'CRIT Rate (%)', crit_dmg: 'CRIT DMG (%)', atk_pct: 'ATK (%)', hp_pct: 'HP (%)', def_pct: 'DEF (%)', em: 'Elemental Mastery', er: 'Energy Recharge (%)', healing: 'Healing Bonus (%)', ...Object.fromEntries(['physical', 'pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro'].map((e) => [`dmg_${e}`, `${e[0]!.toUpperCase()}${e.slice(1)} DMG (%)`])) },
  limitations: [
    'The source does not say which hits are physical. The usual rule is applied; change "Damage type" for infusions and exceptions.',
    'Weapon passives, constellations and character passives are shown but not added. Enter their value under "Other DMG bonus".',
    'Set bonuses are counted when they are a plain number for this hit. Those that depend on the party, on Lunar or Stellar reactions or on extra damage instances are not.', 'Energy needs are not checked, so a build may have too little Energy Recharge to use its burst every time.', 'Transformative and additive reactions, rotations and energy are not modelled.', 'Hits with several different multipliers are left out of the list.',
  ],
  accepts(ctx, slot, item) {
    // Four sets are a single circlet, with nothing for two pieces.
    if (item.kind === 'artifact-set') return !!item.data?.two
    if (slot.id !== 'weapon') return true
    const c = ctx.equipped.character
    return !c || item.data?.weapon === c.data?.weapon
  },
  validate(ctx) {
    const issues: Issue[] = [], { character: c, weapon: w } = ctx.equipped
    if (c && w && c.data?.weapon !== w.data?.weapon) issues.push({ level: 'error', slot: 'weapon', message: `${c.name} uses a ${String(c.data?.weapon)}, not a ${w.type}.` })
    for (const s of setsOf(ctx).pairs) if (Number(s.rarity) < 5) issues.push({ level: 'warning', message: `${s.name} stops at ${s.rarity} stars. Main stats here are those of 5-star pieces.` })
    const type = damageType(c, chosen(ctx), ctx.config.inputs.damage_type)
    if (c && type === 'physical' && ctx.config.inputs.reaction !== 'none') issues.push({ level: 'warning', message: 'This hit is physical, so the amplifying reaction is not counted.' })
    if (c && !hits(c).length) issues.push({ level: 'warning', slot: 'character', message: `${c.name} has no single-value hits in the dataset, so damage is unavailable.` })
    return issues
  },
  /** A piece cannot roll its own main stat, so each one lowers that substat's limit by two. */
  allocation(ctx) {
    const inputs = ROLLS.map((k) => ({ id: `rolls_${k}`, min: 0, max: 10 - 2 * PIECES.filter((p) => ctx.equipped[p]?.stats[k]).length }))
    return { inputs, total: inputs.reduce((n, i) => n + Number(ctx.config.inputs[i.id] ?? 0), 0) }
  },
  calculate(ctx) {
    const metrics: Record<string, number | null> = Object.fromEntries(genshinImpact.metrics.map((m) => [m.id, null])), c = ctx.equipped.character
    if (!c) return { metrics, steps: [] }
    const t = totals(ctx), i = ctx.config.inputs
    Object.assign(metrics, { atk: t.atk, hp: t.hp, def: t.def, em: t.em, er: t.er, crit_rate: t.critRate, crit_dmg: t.critDmg })
    const hit = chosen(ctx)
    if (!hit) return { metrics, steps: [] }
    const level = Math.min(hit.values.length, Math.max(1, Math.round(Number(i.talent_level)))), talent = hit.values[level - 1]! * hit.times
    const res = (Number(i.enemy_res) - Number(i.res_shred) - t.shred) / 100, resMult = res < 0 ? 1 - res / 2 : res < 0.75 ? 1 - res : 1 / (1 + 4 * res)
    const own = Number(i.character_level) + 100, defMult = own / (own + (Number(i.enemy_level) + 100) * (1 - Number(i.def_reduction) / 100))
    const amp = t.type === 'physical' ? 0 : REACTIONS[String(i.reaction)] ?? 0, reaction = amp ? amp * (1 + (2.78 * t.em) / (t.em + 1400) + t.reaction) : 1
    const base = t[hit.stat] * talent, plain = base * (1 + t.dmg) * defMult * resMult * reaction
    Object.assign(metrics, { non_crit: plain, crit: plain * (1 + t.critDmg), average: plain * (1 + t.critRate * t.critDmg) })
    return { metrics, steps: [
      { label: `${hit.stat.toUpperCase()} × talent`, value: base, detail: `${hit.label}, level ${level}: ${(talent * 100).toFixed(1)}%` }, { label: 'Damage bonus', value: 1 + t.dmg, format: 'multiplier', detail: `${t.type[0]?.toUpperCase() ?? ''}${t.type.slice(1)} damage` },
      { label: 'Enemy defence', value: defMult, format: 'multiplier' }, { label: 'Enemy resistance', value: resMult, format: 'multiplier' }, { label: 'Reaction', value: reaction, format: 'multiplier' },
      { label: 'Average critical factor', value: 1 + t.critRate * t.critDmg, format: 'multiplier' }, { label: 'Average hit', value: metrics.average! },
    ] }
  },
}

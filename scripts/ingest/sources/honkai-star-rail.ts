import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, nums, raw, round, slugify, today } from '../util'

const REPO = 'fribbels/hsr-optimizer', url = `https://github.com/${REPO}`
const TRACE: Record<string, string> = { 'ATK%': 'atk_pct', 'HP%': 'hp_pct', 'DEF%': 'def_pct', SPD: 'spd', 'CRIT Rate': 'crit_rate', 'CRIT DMG': 'crit_dmg', 'Effect Hit Rate': 'effect_hit', 'Effect RES': 'effect_res', 'Break Effect': 'break_effect', 'Outgoing Healing Boost': 'healing', 'Energy Regeneration Rate': 'energy', Elation: 'elation' }
const PROPERTY: Record<string, string> = {
  AttackAddedRatio: 'atk_pct', HPAddedRatio: 'hp_pct', DefenceAddedRatio: 'def_pct', SpeedAddedRatio: 'spd_pct', BaseSpeed: 'spd', SpeedDelta: 'spd', HPDelta: 'hp', AttackDelta: 'atk', DefenceDelta: 'def', CriticalChanceBase: 'crit_rate', CriticalDamageBase: 'crit_dmg', StatusProbabilityBase: 'effect_hit', StatusResistanceBase: 'effect_res',
  BreakDamageAddedRatioBase: 'break_effect', HealRatioBase: 'healing', SPRatioBase: 'energy', AllDamageTypeAddedRatio: 'dmg', ElationDamageAddedRatioBase: 'elation', PhysicalAddedRatio: 'dmg_physical', FireAddedRatio: 'dmg_fire', IceAddedRatio: 'dmg_ice', ThunderAddedRatio: 'dmg_lightning', WindAddedRatio: 'dmg_wind', QuantumAddedRatio: 'dmg_quantum', ImaginaryAddedRatio: 'dmg_imaginary',
}
const FLAT = new Set(['spd', 'hp', 'atk', 'def'])
const NAMES: Record<string, string> = { atk_pct: 'ATK%', hp_pct: 'HP%', def_pct: 'DEF%', spd: 'SPD', crit_rate: 'CRIT Rate', crit_dmg: 'CRIT DMG', effect_hit: 'Effect Hit Rate', break_effect: 'Break Effect', healing: 'Outgoing Healing', energy: 'Energy Regeneration', dmg_physical: 'Physical DMG', dmg_fire: 'Fire DMG', dmg_ice: 'Ice DMG', dmg_lightning: 'Lightning DMG', dmg_wind: 'Wind DMG', dmg_quantum: 'Quantum DMG', dmg_imaginary: 'Imaginary DMG', hp: 'HP', atk: 'ATK' }
/** "Increases the wearer's CRIT Rate by 8%." Anything with a condition returns nothing. */
export function always(sentence: string): Record<string, number> {
  if (/\b(when|while|after|if|before|every|at the|dealing|enem|ally|allies|provided|Shield)\b|\/\d/i.test(sentence)) return {}
  const m = /^Increases (?:the )?(?:wearer's )?(.+?) by ([\d.]+)%/.exec(sentence) ?? /^The wearer's (.+?) increases by ([\d.]+)%/.exec(sentence), less = /^Decreases the wearer's SPD by (\d+)%/.exec(sentence)
  if (less) return { spd_pct: -Number(less[1]) }
  if (!m) return {}
  const name = m[1]!, key = /^(\w+) DMG$/.exec(name)?.[1]?.toLowerCase()
  const id = ({ ATK: 'atk_pct', 'Max HP': 'hp_pct', DEF: 'def_pct', SPD: 'spd_pct', 'CRIT Rate': 'crit_rate', 'CRIT DMG': 'crit_dmg', 'Break Effect': 'break_effect', 'Effect Hit Rate': 'effect_hit', 'Effect RES': 'effect_res', 'Energy Regeneration Rate': 'energy', 'Outgoing Healing': 'healing', Elation: 'elation' } as Record<string, string>)[name] ?? (key && NAMES[`dmg_${key}`] ? `dmg_${key}` : undefined)
  return id ? { [id]: Number(m[2]) } : {}
}
type Stats = Record<string, number>
const base = (s: Stats) => ({ base_hp: round(s.HP ?? 0, 2), base_atk: round(s.ATK ?? 0, 2), base_def: round(s.DEF ?? 0, 2) })
interface Affix { property: string; base: number; step: number }

export async function honkaiStarRail(): Promise<GameDataset> {
  const at = (f: string) => raw(REPO, 'main', `src/data/${f}.json`)
  const [d, main, sub, head] = await Promise.all([
    getJson<{ characters: Record<string, { name: string; rarity: number; path: string; element: string; traces: Stats; stats: Stats; unreleased: boolean }>; lightCones: Record<string, { name: string; rarity: number; path: string; stats: Stats; superimpositions: Record<string, Stats>; unreleased: boolean }>; relics: { id: string; name: string; skills: string }[] }>(at('game_data')),
    getJson<Record<string, { affixes: Record<string, Affix> }>>(at('relic_main_affixes')), getJson<Record<string, { affixes: Record<string, Affix> }>>(at('relic_sub_affixes')), commit(REPO, 'main')])
  const out: GameItem[] = [], twice = new Set<string>()
  for (const [id, c] of Object.entries(d.characters)) {
    // Ids ending in b1 are reworked copies of the same character.
    if (c.unreleased || !/^\d+$/.test(id)) continue
    const name = /^Trailblazer/i.test(c.name) || twice.has(c.name) ? `${c.name.replace(/\s*\(.*\)$/, '')} (${c.path}, ${c.element})` : c.name
    if (twice.has(name)) continue
    twice.add(name); twice.add(c.name)
    const traces = Object.fromEntries(Object.entries(c.traces).map(([k, v]) => [TRACE[k] ?? (/^(\w+) DMG Boost$/.exec(k) ? `dmg_${k.split(' ')[0]!.toLowerCase()}` : k), k === 'SPD' ? v : round(v * 100, 2)]))
    out.push({ id: slugify(name), kind: 'character', name, type: c.path, rarity: String(c.rarity), effects: [], tags: [c.element], sourceUrl: url, stats: nums({ ...base(c.stats), ...traces, base_spd: c.stats.SPD, spd: traces.spd, crit_rate: round(c.stats['CRIT Rate']! * 100 + (traces.crit_rate ?? 0), 2), crit_dmg: round(c.stats['CRIT DMG']! * 100 + (traces.crit_dmg ?? 0), 2) }), data: { element: c.element.toLowerCase(), path: c.path } })
  }
  for (const l of Object.values(d.lightCones)) if (!l.unreleased) {
    const own = Object.fromEntries(Object.entries(l.superimpositions['1'] ?? {}).filter(([k]) => PROPERTY[k]).map(([k, v]) => [PROPERTY[k]!, FLAT.has(PROPERTY[k]!) ? v : round(v * 100, 2)]))
    out.push({ id: slugify(l.name), kind: 'light-cone', name: l.name, type: l.path, rarity: String(l.rarity), effects: [], tags: [], sourceUrl: url, stats: nums({ ...base(l.stats), ...own }), data: { path: l.path } })
  }
  for (const r of d.relics) {
    const planar = r.id.startsWith('3'), text = clean(r.skills, 1200), [first, ...rest] = text.split(/(?<=\.)\s+/), add = (list: string[]) => list.reduce<Stats>((o, s) => { for (const [k, v] of Object.entries(always(s))) o[k] = (o[k] ?? 0) + v; return o }, {})
    out.push({ id: slugify(r.name), kind: planar ? 'planar-set' : 'relic-set', name: r.name, effects: planar ? [text] : [`2 pieces: ${first}`, `4 pieces: ${rest.join(' ')}`], tags: [], stats: {}, sourceUrl: url, data: { two: add([first!]), four: planar ? {} : add(rest) } })
  }
  const pieces: Record<string, string> = { '53': 'body', '54': 'feet', '55': 'sphere', '56': 'rope' }
  for (const [group, kind] of Object.entries(pieces)) for (const a of Object.values(main[group]!.affixes)) {
    const id = PROPERTY[a.property]!, v = a.base + a.step * 15
    out.push({ id: `${kind}-${id.replace(/_/g, '-')}`, kind, name: NAMES[id] ?? id, effects: [], tags: [], sourceUrl: url, stats: { [id]: round(FLAT.has(id) ? v : v * 100, 3) } })
  }
  const flat = (g: string) => { const a = Object.values(main[g]!.affixes)[0]!; return round(a.base + a.step * 15, 1) }
  const rolls = Object.fromEntries(Object.values(sub['5']!.affixes).map((a) => [PROPERTY[a.property]!, round((a.base + a.step) * (FLAT.has(PROPERTY[a.property]!) ? 1 : 100), 4)]))
  return { game: 'honkai-star-rail', version: `Data of ${head.date}`, generatedAt: new Date().toISOString(), aux: { head_hp: flat('51'), hands_atk: flat('52'), rolls }, items: out,
    sources: [{ id: 'hsr-optimizer', name: 'Fribbels Honkai: Star Rail Optimizer', url, type: 'public_dataset', licence: 'MIT (code and files); game data © HoYoverse', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Level 80 values with every trace. Unreleased characters are left out.' }] }
}

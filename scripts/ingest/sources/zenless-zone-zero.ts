import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson, getText } from '../http'
import { clean, commit, raw, round, slugify, today } from '../util'

const REPO = 'frzyc/genshin-optimizer', url = `https://github.com/${REPO}`
/** Stat ids of the source. A trailing underscore means a fraction. */
export const STAT: Record<string, string> = {
  hp: 'hp', atk: 'atk', def: 'def', hp_: 'hp_pct', atk_: 'atk_pct', def_: 'def_pct', crit_: 'crit_rate', crit_dmg_: 'crit_dmg', pen: 'pen', pen_: 'pen_ratio', anomProf: 'anomaly_proficiency', anomMas: 'anomaly_mastery', anomMas_: 'anomaly_mastery_pct', impact: 'impact', impact_: 'impact_pct', enerRegen: 'energy', enerRegen_: 'energy_pct', dmg_: 'dmg', dazeInc_: 'daze', shield_: 'shield',
  electric_dmg_: 'dmg_electric', fire_dmg_: 'dmg_fire', ice_dmg_: 'dmg_ice', physical_dmg_: 'dmg_physical', ether_dmg_: 'dmg_ether', wind_dmg_: 'dmg_wind',
}
const NAMES: Record<string, string> = { hp_pct: 'HP%', atk_pct: 'ATK%', def_pct: 'DEF%', crit_rate: 'CRIT Rate', crit_dmg: 'CRIT DMG', pen_ratio: 'PEN Ratio', anomaly_proficiency: 'Anomaly Proficiency', anomaly_mastery_pct: 'Anomaly Mastery', impact_pct: 'Impact', energy_pct: 'Energy Regen', dmg_electric: 'Electric DMG', dmg_fire: 'Fire DMG', dmg_ice: 'Ice DMG', dmg_physical: 'Physical DMG', dmg_ether: 'Ether DMG', dmg_wind: 'Wind DMG' }
const convert = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).filter(([k]) => STAT[k]).map(([k, v]) => [STAT[k]!, round(k.endsWith('_') ? v * 100 : v, 4)]))
/** A W-Engine sentence without a condition, at rank 1. */
function always(text: string): Record<string, number> {
  const s = text.split(/(?<=[a-z\d%])\.\s/)[0]!, m = /^(?:Increases (?:the )?(?:equipper's )?)?(CRIT Rate|CRIT DMG|ATK|Max HP|HP|DEF|PEN Ratio|Anomaly Proficiency|Anomaly Mastery|Impact|Energy Regen) (?:increases )?by ([\d.]+)(%?)(?: and (CRIT Rate|CRIT DMG|ATK) by ([\d.]+)%)?\.?$/.exec(s)
  const id = (name: string, pct: boolean) => ({ 'CRIT Rate': 'crit_rate', 'CRIT DMG': 'crit_dmg', ATK: 'atk_pct', 'Max HP': 'hp_pct', HP: 'hp_pct', DEF: 'def_pct', 'PEN Ratio': 'pen_ratio', 'Anomaly Proficiency': 'anomaly_proficiency', 'Anomaly Mastery': pct ? 'anomaly_mastery_pct' : 'anomaly_mastery', Impact: 'impact_pct', 'Energy Regen': pct ? 'energy_pct' : 'energy' } as Record<string, string>)[name]!
  return m ? { [id(m[1]!, !!m[3])]: Number(m[2]), ...(m[4] && { [id(m[4], true)]: Number(m[5]) }) } : {}
}
interface Char { rarity: string; attribute: string; specialty: string; stats: Record<string, number>; promotionStats: Record<string, number>[]; coreStats: Record<string, number>[] }
interface Engine { rarity: string; type: string; base_statkey: string; base_statvalue: number; second_statkey: string; second_statvalue: number }

export async function zenlessZoneZero(): Promise<GameDataset> {
  const at = (p: string) => raw(REPO, 'master', `libs/zzz/${p}`), text = (f: string) => at(`dm-localization/assets/locales/en/${f}_gen.json`)
  const [d, consts, chars, engines, discs, head] = await Promise.all([getJson<{ char: Record<string, Char>; wengine: Record<string, Engine> }>(at('stats/src/allStat_gen.json')), getText(at('consts/src/disc.ts')), getJson<Record<string, string>>(text('charNames')), getJson<Record<string, string>>(text('wengineNames')), getJson<Record<string, string>>(text('discNames')), commit(REPO, 'master')])
  const out: GameItem[] = [], cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)
  for (const [key, c] of Object.entries(d.char)) {
    if (!chars[key] || !c.stats.hp_base) continue
    const at60 = (k: string) => round(c.stats[`${k}_base`]! + c.stats[`${k}_growth`]! * 59 + (c.promotionStats.at(-1)![k] ?? 0), 3), core = convert(c.coreStats.at(-1)!), s = c.stats
    const { atk = 0, hp = 0, def = 0, crit_rate = 0, crit_dmg = 0, impact = 0, anomaly_mastery = 0, anomaly_proficiency = 0, energy = 0, ...rest } = core
    out.push({ id: slugify(chars[key]!), kind: 'agent', name: chars[key]!, type: cap(c.specialty), rarity: c.rarity, effects: [], tags: [cap(c.attribute)], sourceUrl: url, data: { element: c.attribute, specialty: c.specialty },
      stats: { base_hp: at60('hp') + hp, base_atk: at60('atk') + atk, base_def: at60('def') + def, crit_rate: 5 + crit_rate, crit_dmg: 50 + crit_dmg, base_impact: s.impact! + impact, base_mastery: s.anomMas! + anomaly_mastery, anomaly_proficiency: s.anomProf! + anomaly_proficiency, base_energy: s.enerRegen! + energy, ...rest } })
  }
  for (const [key, w] of Object.entries(d.wengine)) {
    if (!engines[key]) continue
    const t = await getJson<{ phase: string; phaseDescs: string[] }>(text(`wengine_${key}`)), effect = clean(t.phaseDescs[0], 1200), own = convert({ [w.second_statkey]: w.second_statvalue * 2.5 })
    for (const [k, v] of Object.entries(always(effect))) own[k] = (own[k] ?? 0) + v
    // Level 60 with every modification: base x (1 + 9.409 + 5 x 0.8922).
    out.push({ id: slugify(engines[key]!), kind: 'w-engine', name: engines[key]!, type: cap(w.type), rarity: w.rarity, effects: [clean(`${t.phase}: ${effect}`, 1300)], tags: [], sourceUrl: url, stats: { base_atk: round(w.base_statvalue * 14.87, 2), ...own }, data: { specialty: w.type } })
  }
  // The two-piece effects and main stats are a table in the code of the source, not a data file.
  const block = (name: string) => consts.slice(consts.indexOf(name), consts.indexOf('\n}', consts.indexOf(name)))
  const two = Object.fromEntries([...block('export const disc2pEffect').matchAll(/^ {2}(\w+): \{\s*(?:(\w+): ([\d.]+)\s*)?\}/gm)].map((m) => [m[1]!, m[2] ? { [m[2]]: Number(m[3]) } : {}]))
  for (const [key, name] of Object.entries(discs)) {
    if (!(key in two)) continue
    const t = await getJson<{ desc2: string; desc4: string }>(text(`disc_${key}`))
    // Shadow Harmony raises only some attacks.
    out.push({ id: slugify(name), kind: 'disc-set', name, effects: [`2 pieces: ${clean(t.desc2)}`, `4 pieces: ${clean(t.desc4, 1300)}`], tags: [], stats: key === 'ShadowHarmony' ? {} : convert(two[key]!), sourceUrl: url, data: { unique: slugify(name) } })
  }
  const pct = Number(/const m123 = \{[^}]*S: ([\d.]+)/.exec(consts)![1]), main = Object.fromEntries([...block('const mainData').matchAll(/^ {2}(\w+): (?:m123|\{[^}]*S: ([\d.]+) \})/gm)].map((m) => [m[1]!, m[2] ? Number(m[2]) : pct]))
  const elements = Object.keys(main).filter((k) => /^(electric|fire|ice|physical|ether|wind)_dmg_$/.test(k))
  for (const [slot, keys] of [['disc-4', ['hp_', 'atk_', 'def_', 'crit_', 'crit_dmg_', 'anomProf']], ['disc-5', ['hp_', 'atk_', 'def_', 'pen_', ...elements]], ['disc-6', ['hp_', 'atk_', 'def_', 'anomMas_', 'impact_', 'enerRegen_']]] as const)
    for (const k of keys) out.push({ id: `${slot}-${STAT[k]!.replace(/_/g, '-')}`, kind: { 'disc-4': 'disc-four', 'disc-5': 'disc-five', 'disc-6': 'disc-six' }[slot], name: NAMES[STAT[k]!]!, effects: [], tags: [], sourceUrl: url, stats: convert({ [k]: main[k]! }) })
  return { game: 'zenless-zone-zero', version: `Data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: out,
    sources: [{ id: 'genshin-optimizer-zzz', name: 'Zenless Optimizer (frzyc)', url, type: 'public_dataset', licence: 'MIT (code and files); game data © HoYoverse', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Agents at level 60 with every core skill. W-Engines at level 60, rank 1.' }] }
}

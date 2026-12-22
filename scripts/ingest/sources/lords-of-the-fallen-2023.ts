import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, nums, raw, round, slugify, today, uniqueIds } from '../util'

const REPO = 'Slushie7/LOTFCalc', url = `https://github.com/${REPO}`
interface Value { base: number; curve_key: string | null; scaling_type: string }
interface Curve { key: string; _points: [number, number][] }
interface Scaled { stat: string; stat_scaling: Value; stat_curve_key: string | null }
interface Effect { attribute: string; scaling_type: string; value: number; app_type: string }
interface Data {
  curves: Curve[]; base_damages: ({ key: string } & Record<string, Value>)[]; buffs: { key: string; effects: Effect[] }[]
  weapons: { name: string; class_name: string; weight: number; max_upg_level: number; wield_reqs: Record<string, number>; rune_sockets: { rune_sockets: string[]; curve_key: string | null }; defense: Record<string, Value>
    offense: { damage_ar: { bd_key: string; scaled_str: Scaled; scaled_agi: Scaled; scaled_rad: Scaled; scaled_inf: Scaled; two_hand_bonus: number } } }[]
  runes: { name: string; type: string; weapon_buff_key: string; armor_buff_key: string }[]
  armor: { name: string; slot: string; weight_class: string; stats: Record<string, number> }[]
  starting_classes: { name: string; type: string; stats: Record<string, number> }[]
}
const DAMAGE = ['dmg_physical', 'dmg_holy', 'dmg_fire', 'dmg_wither', 'dmg_spell'], CHARACTER = { hp: 'MaxHealth_Vitality', stamina: 'MaxStamina_Endurance', mana: 'MaxMana_FaithChaos', load: 'MaxEquipLoad_VitalityEndurance' }

export async function lordsOfTheFallen(): Promise<GameDataset> {
  const [d, head] = await Promise.all([getJson<Data>(raw(REPO, 'main', 'data/data.json')), commit(REPO, 'HEAD')])
  const curves = new Map(d.curves.map((c) => [c.key, c._points])), items: GameItem[] = [], base = { sourceUrl: url }
  const at = (key: string, x: number) => {
    const p = curves.get(key)!, i = p.findIndex(([a]) => a >= x)
    if (i <= 0) return i ? p.at(-1)![1] : p[0]![1]
    const [x1, y1] = p[i - 1]!, [x2, y2] = p[i]!
    return y1 + ((x - x1) / (x2 - x1)) * (y2 - y1)
  }
  const value = (v: Value, level: number) => (v.curve_key == null ? v.base : v.scaling_type === 'Multiplicative' ? v.base * (at(v.curve_key, level) + 1) : v.base + at(v.curve_key, level))
  const words = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^Scaling (\w+)$/, '$1 scaling'), used = new Set<string>()
  const text = (e: Effect) => clean(`${words(e.attribute)} ${e.scaling_type === 'Multiplicative' ? `×${e.value}` : `${e.value < 0 ? '' : '+'}${e.value}`}${e.app_type ? ` (${e.app_type})` : ''}`)
  // Only effects that are always on can be added up.
  const always = (key: string) => (d.buffs.find((b) => b.key === key)?.effects ?? []).filter((e) => !e.app_type).map((e) => [e.attribute, e.scaling_type === 'Multiplicative' ? 'mul' : 'add', e.value])
  for (const c of d.starting_classes) items.push({ ...base, id: `class-${slugify(c.name)}`, kind: 'class', name: c.name, type: c.type, effects: [], tags: [], stats: {}, data: { base: c.stats } })
  for (const w of d.weapons) {
    const level = w.max_upg_level, ar = w.offense.damage_ar, bd = d.base_damages.find((b) => b.key === ar.bd_key)!, sockets = w.rune_sockets.curve_key ? w.rune_sockets.rune_sockets.slice(0, Math.floor(at(w.rune_sockets.curve_key, level) + 1e-9)) : []
    const shield = w.class_name === 'Shields', scaled = [ar.scaled_str, ar.scaled_agi, ar.scaled_rad, ar.scaled_inf]
    for (const s of scaled) if (s.stat_curve_key) used.add(s.stat_curve_key)
    items.push({ ...base, id: slugify(w.name), kind: shield ? 'shield' : w.class_name === 'Catalysts' ? 'catalyst' : 'weapon', name: w.name, type: w.class_name, effects: [], tags: [],
      stats: nums({ weight: w.weight, ...(shield && Object.fromEntries([['physical', 'def_physical'], ['holy', 'def_holy'], ['fire', 'def_fire'], ['wither', 'def_wither'], ['stability', 'stability']].map(([k, f]) => [`block_${k}`, round(Math.min(1, value(w.defense[f!]!, level)) * 100, 2)]))) }),
      data: { req: nums(w.wield_reqs), sockets, level, ...(!shield && { damage: DAMAGE.map((k) => round(value(bd[k] as Value, level), 3)), scaling: scaled.map((s) => round(value(s.stat_scaling, level), 3)), curves: scaled.map((s) => s.stat_curve_key), two: ar.two_hand_bonus }) } })
  }
  for (const r of d.runes) for (const [kind, key] of [['weapon', r.weapon_buff_key], ['shield', r.armor_buff_key]] as const) {
    const effects = d.buffs.find((b) => b.key === key)?.effects ?? []
    items.push({ ...base, id: `${kind}-${slugify(r.name)}`, kind: `${kind}-rune`, name: r.name, type: r.type, effects: effects.map(text), tags: [], stats: {}, data: { unique: r.name, socket: r.type[0], effects: always(key) } })
  }
  for (const a of d.armor) items.push({ ...base, id: slugify(a.name), kind: a.slot.toLowerCase(), name: a.name, type: a.weight_class, effects: [], tags: [], stats: nums(Object.fromEntries(Object.entries(a.stats).filter(([k]) => k !== 'kick_mult'))) })
  const table = (key: string, top = 99) => Array.from({ length: top + 1 }, (_, x) => round(at(key, x), 3))
  return { game: 'lords-of-the-fallen-2023', version: 'Version 2.5', generatedAt: new Date().toISOString(), items: uniqueIds(items),
    aux: { scaling: Object.fromEntries([...used].map((k) => [k, table(k)])), character: Object.fromEntries(Object.entries(CHARACTER).map(([k, key]) => [k, table(key, 198)])) },
    sources: [{ id: 'lotfcalc', name: 'LOTFCalc', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Hexworks / CI Games', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Exported from the game’s own tables. Weapons are stored at their highest upgrade.' }] }
}

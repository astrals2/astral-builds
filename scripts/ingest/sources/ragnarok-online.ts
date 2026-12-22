import { load } from 'js-yaml'
import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'rathena/rathena', url = `https://github.com/${REPO}`
export const JOBS: [string, string][] = [['Knight', 'Knight'], ['Crusader', 'Crusader'], ['Wizard', 'Wizard'], ['Sage', 'Sage'], ['Hunter', 'Hunter'], ['BardDancer', 'Bard and Dancer'], ['Assassin', 'Assassin'], ['Rogue', 'Rogue'], ['Blacksmith', 'Blacksmith'], ['Alchemist', 'Alchemist'], ['Priest', 'Priest'], ['Monk', 'Monk'], ['Gunslinger', 'Gunslinger'], ['Ninja', 'Ninja']]
const STATS: Record<string, string> = { bStr: 'str', bAgi: 'agi', bVit: 'vit', bInt: 'int', bDex: 'dex', bLuk: 'luk', bBaseAtk: 'attack', bAtk: 'attack', bMatk: 'matk', bAtkRate: 'attack_pct', bMatkRate: 'matk_pct', bMaxHP: 'max_hp', bMaxHPrate: 'max_hp_pct', bMaxSP: 'max_sp', bMaxSPrate: 'max_sp_pct', bMdef: 'mdef', bDef: 'defense', bAspdRate: 'attack_speed_pct', bCritical: 'critical', bHit: 'hit', bFlee: 'flee', bLongAtkRate: 'ranged_pct', bShortAtkRate: 'melee_pct', bVariableCastrate: 'cast_time_pct' }

/** Plain bonuses that are not inside a condition. A bonus whose value depends on refining or level is not a number here. */
export function scriptBonuses(script: string): Record<string, number> {
  const out: Record<string, number> = {}
  let depth = 0, conditional = false
  for (const line of script.split('\n').map((l) => l.replace(/\/\/.*$/, '').trim()).filter(Boolean)) {
    const m = /^bonus (b\w+),\s*(-?\d+);$/.exec(line), id = m && STATS[m[1]!]
    if (id && !depth && !conditional) out[id] = (out[id] ?? 0) + Number(m![2])
    conditional = /^(if|else|for|while|switch)\b/.test(line) && !/[;{}]$/.test(line)
    depth = Math.max(0, depth + (line.match(/\{/g)?.length ?? 0) - (line.match(/\}/g)?.length ?? 0))
  }
  return out
}

interface Row { Id: number; Name: string; Type: string; SubType?: string; Attack?: number; MagicAttack?: number; Defense?: number; Slots?: number; Jobs?: Record<string, boolean>; Classes?: Record<string, boolean>; Locations?: Record<string, boolean>; EquipLevelMin?: number; Script?: string; Gender?: string }
const PLACE: Record<string, string> = { Head_Top: 'head-top', Head_Mid: 'head-mid', Head_Low: 'head-low', Armor: 'armor', Right_Hand: 'weapon', Both_Hand: 'weapon', Left_Hand: 'shield', Garment: 'garment', Shoes: 'shoes', Both_Accessory: 'accessory', Right_Accessory: 'accessory', Left_Accessory: 'accessory' }

/** Items of game masters, events and temporary servers: ordinary players cannot count on them. */
const UNOBTAINABLE = /^(Angra Manyu|Ahura Mazdah|Amesha Spenta)$|boosting|-LT\b|\[not for sale\]|anniversary|memorial|short-term|\bGM\b|\btest\b/i

export async function ragnarokOnline(): Promise<GameDataset> {
  const [text, head] = await Promise.all([getText(raw(REPO, 'master', 'db/re/item_db_equip.yml')), commit(REPO, 'master')])
  const rows = (load(text) as { Body: Row[] }).Body
  const items: GameItem[] = JOBS.map(([job, name]) => ({ id: slugify(job), kind: 'character', name, stats: {}, effects: [], tags: [], sourceUrl: url }))
  for (const r of rows) {
    const places = Object.keys(r.Locations ?? {}), kind = places.length === 1 ? PLACE[places[0]!] : places.every((p) => p.startsWith('Head_')) ? PLACE[places[0]!] : undefined
    const name = clean(r.Name, 100)
    if (!kind || !name || UNOBTAINABLE.test(name) || (r.Classes && !['All', 'Normal', 'Upper', 'All_Upper'].some((c) => r.Classes![c]))) continue
    const classes = JOBS.map(([j]) => j).filter((j) => (!r.Jobs || r.Jobs.All ? r.Jobs?.[j] !== false : r.Jobs[j])).map(slugify)
    const stats = scriptBonuses(r.Script ?? ''), add = (k: string, v?: number) => { if (v) stats[k] = (stats[k] ?? 0) + v }
    add('attack', r.Attack); add('matk', r.MagicAttack); add('defense', r.Defense)
    if (!classes.length || !Object.keys(stats).length) continue
    items.push({ id: `${slugify(name)}-${r.Id}`, kind, name, ...(r.SubType && { type: r.SubType }), tags: r.Slots ? [`${r.Slots} card slot${r.Slots > 1 ? 's' : ''}`] : [], stats, effects: [], sourceUrl: url, data: { level: r.EquipLevelMin ?? 1, ...(classes.length < JOBS.length && { classes }), ...(places[0] === 'Both_Hand' && { twoHanded: true }), ...(places.length > 1 && { covers: places.map((p) => PLACE[p]) }) } })
  }
  return { game: 'ragnarok-online', version: `rAthena renewal database of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'rathena', name: 'rAthena renewal item database', url, type: 'community_reference', licence: 'GPL-3.0 (rAthena). Ragnarok Online © Gravity and Lee Myoungjin', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'A community server emulator, not the official game. Values can differ on official servers. This data file is derived from GPL-3.0 files and stays under that licence.' }] }
}

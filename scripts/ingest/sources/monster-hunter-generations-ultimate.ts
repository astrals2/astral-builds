import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { GameDataset, GameItem } from '../../../src/core/types'
import { getBytes } from '../http'
import { clean, commit, nums, raw, slugify, today, uniqueIds, unzipBytes } from '../util'

const REPO = 'gatheringhallstudios/MHGenDatabase', url = `https://github.com/${REPO}`
interface Weapon { _id: number; wtype: string; attack: number; element: string; element_attack: number; defense: number; sharpness: string | null; affinity: string; num_slots: number; name: string; rarity: number }
interface Armor { _id: number; slot: string; defense: number; max_defense: number; fire_res: number; thunder_res: number; dragon_res: number; water_res: number; ice_res: number; gender: number; hunter_type: number; num_slots: number; name: string; rarity: number }
const KIND: Record<string, string> = { Head: 'head', Body: 'chest', Arms: 'arms', Waist: 'waist', Legs: 'legs' }, COLOURS = ['red', 'orange', 'yellow', 'green', 'blue', 'white', 'purple']

export async function monsterHunterGenerationsUltimate(): Promise<GameDataset> {
  const [zip, head] = await Promise.all([getBytes(raw(REPO, 'develop', 'app/src/main/assets/databases/mhgu.db.zip')), commit(REPO, 'HEAD')])
  // SQLite needs a file. It goes to a private folder and is removed at once.
  const dir = mkdtempSync(join(tmpdir(), 'ingest-')), file = join(dir, 'data.db')
  writeFileSync(file, unzipBytes(zip, ['mhgu.db']).get('mhgu.db')!)
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const all = <T>(sql: string) => db.prepare(sql).all() as unknown as T[], points = new Map<number, Record<string, number>>()
    for (const p of all<{ item_id: number; name: string; point_value: number }>('select p.item_id, t.name, p.point_value from item_to_skill_tree p join skill_trees t on t._id = p.skill_tree_id')) points.set(p.item_id, { ...points.get(p.item_id), [p.name]: p.point_value })
    const text = (p: Record<string, number>) => Object.entries(p).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`), out: GameItem[] = [], base = { sourceUrl: url, tags: [] as string[] }
    for (const w of all<Weapon>('select w.*, i.name, i.rarity from weapons w join items i on i._id = w._id where w.final = 1')) {
      // Units of 10 for each colour: without a skill, with Sharpness +1, with Sharpness +2.
      const bars = w.sharpness?.split(' ').map((b) => Object.fromEntries(b.split('.').map((n, i) => [COLOURS[i], Number(n) * 10])))
      out.push({ ...base, id: slugify(`${w.name} ${w.wtype}`), kind: 'weapon', name: clean(w.name, 80), type: w.wtype, rarity: String(w.rarity), effects: [],
        stats: nums({ raw: w.attack, affinity: Number.parseInt(w.affinity) || 0, defense: w.defense, ...(w.element && { [`element_${w.element.toLowerCase()}`]: w.element_attack }) }), data: { slots: w.num_slots, hunter: ['Bow', 'Light Bowgun', 'Heavy Bowgun'].includes(w.wtype) ? 'gunner' : 'blade', sharpness: bars ?? null } })
    }
    for (const a of all<Armor>('select a.*, i.name, i.rarity from armor a join items i on i._id = a._id')) {
      const p = points.get(a._id) ?? {}
      out.push({ ...base, id: slugify(a.name), kind: KIND[a.slot]!, name: clean(a.name, 80), type: a.rarity >= 8 ? 'G Rank' : a.rarity >= 4 ? 'High Rank' : 'Low Rank', rarity: String(a.rarity), effects: text(p),
        stats: nums({ defense: a.max_defense || a.defense, res_fire: a.fire_res, res_water: a.water_res, res_thunder: a.thunder_res, res_ice: a.ice_res, res_dragon: a.dragon_res }), data: { slots: a.num_slots, points: p, hunter: ['blade', 'gunner', 'both'][a.hunter_type], ...(a.gender < 2 && { gender: a.gender ? 'female' : 'male' }) } })
    }
    for (const d of all<{ _id: number; num_slots: number; name: string }>('select d._id, d.num_slots, i.name from decorations d join items i on i._id = d._id')) { const p = points.get(d._id) ?? {}; if (Object.keys(p).length) out.push({ ...base, id: slugify(d.name), kind: 'decoration', name: clean(d.name, 80), effects: text(p), stats: { size: d.num_slots }, data: { points: p } }) }
    const skills: Record<string, { points: number; name: string; text: string }[]> = {}
    for (const s of all<{ tree: string; p: number; name: string; description: string }>('select t.name tree, s.required_skill_tree_points p, s.name, s.description from skills s join skill_trees t on t._id = s.skill_tree_id order by abs(s.required_skill_tree_points)')) (skills[s.tree] ??= []).push({ points: s.p, name: clean(s.name, 60), text: clean(s.description, 200) })
    return { game: 'monster-hunter-generations-ultimate', version: `Database of ${head.date}`, generatedAt: new Date().toISOString(), aux: { skills }, items: uniqueIds(out),
      sources: [{ id: 'mhgu-database', name: 'MHGU Database', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Capcom', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Only the last form of each weapon is kept.' }] }
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }) }
}

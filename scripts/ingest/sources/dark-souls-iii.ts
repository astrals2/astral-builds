import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { commit, nums, raw, round, slugify, today, uniqueIds } from '../util'

const REPO = 'corvinus2003/AshenBuild', url = `https://github.com/${REPO}`
interface Weapon { name: string; kind: string; category: string; paired?: boolean; weight: number; req?: number[]; variants?: { infusion: string; req: number[]; sat: number[]; lv: number[][] }[]; catalyst?: { schools: number[]; curves: number[]; spellBuff: number[][] } }
interface Armor { name: string; slot: string; weight: number; poise: number; physicalDefense: Record<string, number>; elementalDefense: Record<string, number>; resistances: Record<string, number> }
interface Ring { name: string; weight: number; effect: string; equipLoadMultiplier?: number; statBonuses?: Record<string, number>; absorption?: Record<string, number>; attackBonus?: Record<string, number>; poiseBonus?: number; special?: string }
interface Class { name: string; baseStats: Record<string, number> }
const ATTR: Record<string, string> = { vigor: 'vigor', attunement: 'attunement', endurance: 'endurance', vitality: 'vitality', strength: 'str', dexterity: 'dex', intelligence: 'int', faith: 'fai', luck: 'luck' }
const renamed = (o: Record<string, number> = {}, prefix = '') => Object.fromEntries(Object.entries(o).map(([k, v]) => [prefix + (ATTR[k] ?? k), v]))

export async function darkSouls3(): Promise<GameDataset> {
  const at = <T>(f: string) => getJson<T>(raw(REPO, 'main', `AshenBuild/GameData/${f}.json`))
  const [weapons, armor, rings, classes, curves, head] = await Promise.all([at<Weapon[]>('Weapons'), at<Armor[]>('Armor'), at<Ring[]>('Rings'), at<Class[]>('StartingClasses'), at<Record<string, number[]>>('Curves'), commit(REPO, 'HEAD')])
  const items: GameItem[] = [], base = { sourceUrl: url }
  for (const c of classes) items.push({ ...base, id: slugify(c.name), kind: 'class', name: c.name, effects: [], tags: [], stats: {}, data: { base: renamed(c.baseStats) } })
  // Shields and bows only have a base attack in the source, so they are left out.
  for (const w of weapons) {
    if (w.variants) items.push({ ...base, id: slugify(w.name), kind: 'weapon', name: w.name, type: w.category, effects: [], tags: w.paired ? ['paired'] : [], stats: { weight: w.weight },
      data: { paired: !!w.paired, variants: Object.fromEntries(w.variants.map((v) => [v.infusion, { req: v.req, curves: v.sat, row: v.lv.at(-1)!.slice(0, 10), level: v.lv.length - 1 }])) } })
    else if (w.catalyst) items.push({ ...base, id: slugify(w.name), kind: 'catalyst', name: w.name, type: w.category, effects: [], tags: ['sorcery', 'miracle', 'pyromancy'].filter((_, i) => w.catalyst!.schools[i]), stats: { weight: w.weight },
      data: { req: w.req ?? [0, 0, 0, 0], curves: w.catalyst.curves, buff: w.catalyst.spellBuff.at(-1)! } })
  }
  for (const a of armor) items.push({ ...base, id: slugify(a.name), kind: a.slot, name: a.name, effects: [], tags: [], stats: nums({ weight: a.weight, poise: a.poise, ...a.physicalDefense, ...a.elementalDefense, ...renamed(a.resistances, 'res_') }) })
  for (const r of rings) items.push({ ...base, id: slugify(r.name), kind: 'ring', name: r.name, effects: [r.effect], tags: [], data: { unique: r.name.replace(/ \+\d$/, ''), ...(r.special && { special: r.special }) },
    stats: nums({ weight: r.weight, poise: r.poiseBonus, load_pct: r.equipLoadMultiplier ? round((r.equipLoadMultiplier - 1) * 100) : 0, ...renamed(r.statBonuses, 'plus_'), ...renamed(r.absorption, 'abs_'), ...renamed(r.attackBonus, 'atk_') }) })
  return { game: 'dark-souls-iii', version: 'Patch 1.15.2 (Regulation 1.35)', generatedAt: new Date().toISOString(), aux: { curves: Object.fromEntries(Object.entries(curves).map(([k, v]) => [k, v.map((n) => round(n, 3))])) }, items: uniqueIds(items),
    sources: [{ id: 'ashen-build', name: 'Ashen Build', url, type: 'public_dataset', licence: 'MIT (code and files); game data © FromSoftware / Bandai Namco', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Weapons, catalysts and curves come from the game’s parameter files. Weapons are stored at their highest upgrade.' }] }
}

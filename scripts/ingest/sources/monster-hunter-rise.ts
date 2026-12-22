import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, nums, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'lunafoxfire/mhr-build-planner', url = `https://github.com/${REPO}`, COLOURS = ['red', 'orange', 'yellow', 'green', 'blue', 'white', 'purple']
interface Skill { name: string; level: number }
interface Weapon { name: string; type: string; rarity: number; slots: number[]; stats: { attack: number; affinity: number; defense: number; element: { type: string; power: number } | null; status: { type: string; power: number } | null }; sharpness: number[]; maxSharpness: number[] }
interface Armor { name: string; type: string; rarity: number; slots: number[]; stats: Record<string, number>; skills: Skill[] }
const KIND: Record<string, string> = { HEAD: 'head', BODY: 'chest', ARMS: 'gloves', WAIST: 'waist', LEGS: 'legs' }
const title = (s: string) => s.toLowerCase().split('_').map((w) => (w === 'and' ? w : w[0]!.toUpperCase() + w.slice(1))).join(' ')

export async function monsterHunterRise(): Promise<GameDataset> {
  const at = <T>(f: string) => getJson<T>(raw(REPO, 'master', `data/${f}.json`))
  const [weapons, armor, skills, decorations, head] = await Promise.all([at<Weapon[]>('weapons'), at<Armor[]>('armor'), at<{ name: string; description: string; levels: { description: string }[] }[]>('skills'), at<{ name: string; skill: Skill; size: number }[]>('decorations'), commit(REPO, 'HEAD')])
  /** Sharpness for each Handicraft level: the full bar, cut 10 units shorter for each missing level. */
  const bars = (w: Weapon) => {
    const extra = w.maxSharpness.reduce((a, b) => a + b, 0) - w.sharpness.reduce((a, b) => a + b, 0)
    return Array.from({ length: Math.floor(extra / 10) + 1 }, (_, level) => {
      const bar = [...w.maxSharpness]
      let cut = extra - 10 * level
      for (let c = 6; c >= 0; c--) { const take = Math.min(cut, bar[c]!); bar[c]! -= take; cut -= take }
      return Object.fromEntries(COLOURS.map((c, i) => [c, bar[i]!]))
    })
  }
  const items: GameItem[] = [], text = (list: Skill[]) => list.map((s) => `${s.name} ${s.level}`), base = { sourceUrl: url, tags: [] as string[] }
  for (const w of weapons) {
    if (!w.stats.attack) continue
    const e = w.stats.element ?? w.stats.status
    items.push({ ...base, id: slugify(`${w.name} ${title(w.type)}`), kind: 'weapon', name: w.name, type: title(w.type), rarity: String(w.rarity), effects: [],
      stats: nums({ raw: w.stats.attack, affinity: w.stats.affinity, defense: w.stats.defense, ...(w.stats.element && { [`element_${w.stats.element.type}`]: w.stats.element.power }) }),
      data: { slots: w.slots, sharpness: w.sharpness.some(Boolean) ? bars(w) : null, element: e && { type: e.type, damage: e.power, kind: w.stats.element ? 'element' : 'status' } } })
  }
  for (const a of armor) items.push({ ...base, id: slugify(a.name), kind: KIND[a.type]!, name: a.name, type: a.rarity >= 8 ? 'Master Rank' : a.rarity >= 4 ? 'High Rank' : 'Low Rank', rarity: String(a.rarity), effects: text(a.skills), data: { slots: a.slots, skills: a.skills },
    stats: nums({ defense: a.stats.defense, ...Object.fromEntries(['fire', 'water', 'thunder', 'ice', 'dragon'].map((k) => [`res_${k}`, a.stats[`${k}Res`]])) }) })
  for (const j of decorations) items.push({ ...base, id: slugify(j.name), kind: 'decoration', name: j.name, effects: text([j.skill]), stats: { slot: j.size }, data: { skills: [j.skill] } })
  return { game: 'monster-hunter-rise', version: `Sunbreak data of ${head.date}`, generatedAt: new Date().toISOString(), items: uniqueIds(items),
    aux: { sets: {}, skills: Object.fromEntries(skills.map((s) => [s.name, { description: clean(s.description), ranks: s.levels.map((l, i) => ({ level: i + 1, text: clean(l.description) })) }])) },
    sources: [{ id: 'mhr-build-planner', name: 'MHR Build Planner', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Capcom', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Its author read the values from Kiranico. The file is older than the last Sunbreak updates, so the newest gear is missing.' }] }
}

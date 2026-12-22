import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'Tmktahu/WakForge', url = `https://github.com/${REPO}`
interface Item { id: number; name: string; level: number; rarity: number; type: { name: string; validSlots: string[]; disabledSlots: string[] }; equipEffects: Record<string, { id: number; values: number[]; description: string }> | null; properties: { id: number }[] | null }
/** Effect ids of the game files. The second id of a pair is the reduction. */
const EFFECT: Record<number, [string, 1 | -1]> = {
  20: ['hp', 1], 21: ['hp', -1], 26: ['healing', 1], 31: ['ap', 1], 56: ['ap', -1], 41: ['mp', 1], 42: ['mp', -1], 57: ['mp', -1], 71: ['res_rear', 1], 1063: ['res_rear', -1], 80: ['res_all', 1], 90: ['res_all', -1], 100: ['res_all', -1], 82: ['res_fire', 1], 97: ['res_fire', -1], 83: ['res_water', 1], 98: ['res_water', -1], 84: ['res_earth', 1], 96: ['res_earth', -1], 85: ['res_air', 1],
  120: ['mastery_all', 1], 130: ['mastery_all', -1], 122: ['mastery_one', 1], 123: ['mastery_one', 1], 124: ['mastery_one', 1], 125: ['mastery_one', 1], 149: ['crit_mastery', 1], 1056: ['crit_mastery', -1], 150: ['crit', 1], 168: ['crit', -1], 160: ['range', 1], 161: ['range', -1], 171: ['initiative', 1], 172: ['initiative', -1], 173: ['lock', 1], 174: ['lock', -1], 175: ['dodge', 1], 176: ['dodge', -1], 177: ['will', 1],
  180: ['rear', 1], 181: ['rear', -1], 184: ['control', 1], 191: ['wp', 1], 192: ['wp', -1], 194: ['wp', -1], 875: ['block', 1], 876: ['block', -1], 988: ['res_crit', 1], 1062: ['res_crit', -1], 1052: ['melee', 1], 1059: ['melee', -1], 1053: ['distance', 1], 1060: ['distance', -1], 1055: ['berserk', 1], 1061: ['berserk', -1],
}
const COUNT = ['', 'one', 'two', 'three', 'all'], RARITY = ['Common', 'Unusual', 'Rare', 'Mythical', 'Legendary', 'Relic', 'Souvenir', 'Epic']
const KIND: Record<string, string> = { NECK: 'neck', LEGS: 'legs', BACK: 'back', BELT: 'belt', HEAD: 'head', SHOULDERS: 'shoulders', SECOND_WEAPON: 'offhand', ACCESSORY: 'emblem', CHEST: 'chest', PET: 'pet', MOUNT: 'mount' }

export async function wakfu(): Promise<GameDataset> {
  const [items, head] = await Promise.all([getJson<Item[]>(raw(REPO, 'main', 'src/models/item_data.json')), commit(REPO, 'HEAD')])
  const out: GameItem[] = []
  const kindOf = (i: Item) => { const s = i.type.validSlots; return s.includes('LEFT_HAND') ? 'ring' : s[0] === 'FIRST_WEAPON' ? (i.type.disabledSlots.includes('SECOND_WEAPON') ? 'weapon-two-handed' : 'weapon') : KIND[s[0] ?? ''] }
  // The same item exists at several rarities. Keep the best version for each level.
  const best = new Map<string, Item>()
  for (const i of items) { const k = `${i.name}|${i.level}|${kindOf(i)}`, b = best.get(k); if (kindOf(i) && i.name && i.equipEffects && (!b || i.rarity > b.rarity)) best.set(k, i) }
  for (const i of best.values()) {
    const kind = kindOf(i)!, stats: Record<string, number> = {}, effects: string[] = []
    for (const e of Object.values(i.equipEffects!)) {
      const v = Math.floor((e.values[0] ?? 0) + (e.values[1] ?? 0) * i.level), add = (k: string, n: number) => { if (n) stats[k] = (stats[k] ?? 0) + n }
      if (EFFECT[e.id]) add(EFFECT[e.id]![0], v * EFFECT[e.id]![1])
      else if (e.id === 1068 || e.id === 1069) add(`${e.id === 1068 ? 'mastery' : 'res'}_${COUNT[Math.min(4, e.values[2] ?? 4)]}`, v)
      else if (e.id === 304) effects.push('Has a special effect that is not in the numbers.')
    }
    if (!Object.keys(stats).length) continue
    const relic = i.properties?.some((p) => p.id === 8), epic = i.properties?.some((p) => p.id === 12)
    out.push({ id: slugify(i.name), kind, name: clean(i.name, 100), type: `${RARITY[i.rarity] ?? 'Common'}, level ${i.level}`, rarity: String(i.rarity), effects: [...new Set(effects)], tags: [], stats, sourceUrl: url, data: { level: i.level, unique: [`name:${i.name}`, ...(relic ? ['a relic'] : []), ...(epic ? ['an epic'] : [])] } })
  }
  return { game: 'wakfu', version: `Data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(out),
    sources: [{ id: 'wakforge', name: 'WakForge', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Ankama', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Item values are the ones of the game files. Only the best rarity of each item and level is kept.' }] }
}

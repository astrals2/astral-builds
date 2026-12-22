import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, slugify, today, uniqueIds } from '../util'

const API = 'https://db.ygoprodeck.com/api/v7/cardinfo.php?misc=yes', GUIDE = 'https://ygoprodeck.com/api-guide/'
/** A core holds every card of its archetype, so only archetypes of this size are listed. */
export const MAIN = { least: 8, most: 20 }, EXTRA_MOST = 15

export interface Card { id: number; name: string; archetype?: string; frameType: string; type?: string; desc?: string; ygoprodeck_url?: string; misc_info?: { formats?: string[] }[] }

export function ygoItems(cards: Card[]): GameItem[] {
  const groups = new Map<string, Card[]>()
  for (const c of cards) if (c.archetype && !['token', 'skill'].includes(c.frameType) && c.misc_info?.[0]?.formats?.includes('Master Duel')) groups.set(c.archetype, [...(groups.get(c.archetype) ?? []), c])
  const extra = (c: Card) => /^(fusion|synchro|xyz|link)/.test(c.frameType)
  const out: GameItem[] = []
  for (const [name, list] of [...groups].sort((a, b) => a[0].localeCompare(b[0]))) {
    const side = list.filter(extra).length, main = list.length - side
    if (main < MAIN.least || main > MAIN.most || side > EXTRA_MOST) continue
    const id = slugify(name)
    out.push({ id, kind: 'archetype', name: clean(name, 80), stats: {}, effects: [], tags: [], sourceUrl: GUIDE })
    for (const c of list.sort((a, b) => a.name.localeCompare(b.name))) {
      const type = c.frameType === 'spell' || c.frameType === 'trap' ? c.frameType : 'monster'
      out.push({ id: slugify(c.name), kind: extra(c) ? 'extra' : 'main', name: clean(c.name, 120), type: clean(c.type, 60), stats: { [`${type}s`]: 1 }, effects: c.desc ? [clean(c.desc, 1500)] : [], tags: [], ...(c.ygoprodeck_url && { sourceUrl: c.ygoprodeck_url }), data: { classes: [id], unique: String(c.id) } })
    }
  }
  return uniqueIds(out)
}

export async function yuGiOhMasterDuel(): Promise<GameDataset> {
  const { data } = await getJson<{ data: Card[] }>(API)
  return { game: 'yu-gi-oh-master-duel', version: `YGOPRODeck cards of ${today()}`, generatedAt: new Date().toISOString(), aux: {}, items: ygoItems(data),
    sources: [{ id: 'ygoprodeck', name: 'YGOPRODeck API', url: GUIDE, type: 'community_reference', licence: 'Free to use (YGOPRODeck API guide). Card names and text © Konami', reliability: 'medium', verifiedAt: today(), notes: 'Cards marked as part of Master Duel. The Master Duel forbidden and limited list is not in this data.' }] }
}

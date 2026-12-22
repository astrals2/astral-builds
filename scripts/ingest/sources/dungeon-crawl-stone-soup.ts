import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, slugify, today, uniqueIds } from '../util'

const TAG = '0.33.1'
const SOURCE = `https://github.com/crawl/crawl/blob/${TAG}/crawl-ref/source/item-prop.cc`
const SLOTS: Record<string, string> = { BODY_ARMOUR: 'body', OFFHAND: 'shield', CLOAK: 'cloak', HELMET: 'helmet', GLOVES: 'gloves', BOOTS: 'boots' }
/** Sizes too big for a medium character to use in that way. */
const BIG = ['LARGE', 'GIANT', 'NUM_SIZE_LEVELS']

export function crawlItems(source: string): GameItem[] {
  // Blocks for the old version hold only removed items.
  const code = source.replace(/\/\/.*$/gm, '').replace(/^#if TAG_MAJOR_VERSION == 34$[\s\S]*?^#(?:else|endif).*$/gm, '')
  const out: GameItem[] = []
  const item = (kind: string, name: string, stats: Record<string, number>, data?: Record<string, unknown>, type?: string): GameItem =>
    ({ id: slugify(name), kind, name: clean(name, 80), ...(type && { type }), stats, effects: [], tags: [], sourceUrl: SOURCE, ...(data && { data }) })
  for (const m of code.matchAll(/\{\s*WPN_\w+,\s*"([^"]+)",\s*(-?\d+),\s*(-?\d+),\s*(\d+),\s*SK_(\w+),\s*SIZE_(\w+),\s*(SIZE_\w+|NUM_SIZE_LEVELS),/g)) {
    const [, name, damage, accuracy, delay, skill, min2h, min1h] = m
    if (BIG.includes(min2h!)) continue
    out.push(item('weapon', name!, { damage: Number(damage), accuracy: Number(accuracy), delay: Number(delay) }, { twoHanded: BIG.includes(min1h!.replace(/^SIZE_/, '')) }, skill!.replace(/_/g, ' ').toLowerCase()))
  }
  const armour = (name: string, slot: string, ac: string, ev: string) => {
    const kind = SLOTS[slot]
    // In the off hand the first number is the shield value, not armour class.
    if (kind) out.push(item(kind, name, { ...(kind === 'shield' ? { shield: Number(ac) } : { ac: Number(ac) }), encumbrance: -Number(ev) / 10 }))
  }
  for (const m of code.matchAll(/\{\s*ARM_(\w+),\s*"([^"]+)",\s*(\d+),\s*(-?\d+),\s*\d+,\s*SLOT_(\w+),/g)) if (m[1] !== 'ORB') armour(m[2]!, m[5]!, m[3]!, m[4]!)
  for (const m of code.matchAll(/^\s+DRAGON_ARMOUR\(\w+,\s*"([^"]+)",\s*(\d+),\s*(-?\d+),/gm)) armour(`${m[1]} dragon scales`, 'BODY_ARMOUR', m[2]!, m[3]!)
  return uniqueIds(out)
}

export async function dungeonCrawlStoneSoup(): Promise<GameDataset> {
  const items = crawlItems(await getText(`https://raw.githubusercontent.com/crawl/crawl/${TAG}/crawl-ref/source/item-prop.cc`))
  if (items.length < 60) throw new Error('Dungeon Crawl: the item table gave too few items')
  return { game: 'dungeon-crawl-stone-soup', version: TAG, generatedAt: new Date().toISOString(), aux: {}, items,
    sources: [{ id: 'crawl-item-prop', name: `Dungeon Crawl Stone Soup ${TAG} item tables`, url: SOURCE, type: 'public_dataset', licence: 'GPL-2.0-or-later', reliability: 'high', verifiedAt: today(), notes: 'Official source code. Base numbers of weapons and armour only.' }] }
}

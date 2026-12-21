import { readFileSync } from 'node:fs'
import { openEmbedded, type Db } from '@/db/client'
import { migrate } from '@/db/migrate'
import { applyDataset, syncCatalog } from '@/modules/ingestion'
import type { GameDataset } from '@/core/types'

export const smallDataset = (slug: string, keep: string[]): GameDataset => {
  const d = JSON.parse(readFileSync(`data/games/${slug}.json`, 'utf8')) as GameDataset
  return { ...d, items: d.items.filter((i) => keep.includes(i.id)) }
}
export const WF = ['soma-prime', 'serration', 'split-chamber', 'hellfire', 'rhino-prime', 'point-strike']
export async function testDb(): Promise<Db> {
  const db = await openEmbedded()
  await migrate(db)
  await syncCatalog(db)
  await applyDataset(db, smallDataset('warframe', WF))
  return db
}

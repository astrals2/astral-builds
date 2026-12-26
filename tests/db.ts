import { readFileSync } from 'node:fs'
import { openEmbedded, type Db } from '@/db/client'
import { migrate } from '@/db/migrate'
import { memorySource, setCatalogue, type SeedBuild, type SeedGuide } from '@/modules/catalogue'
import { applyDataset, syncCatalog } from '@/modules/ingestion'
import type { GameDataset } from '@/core/types'

export const smallDataset = (slug: string, keep: string[]): GameDataset => {
  const d = JSON.parse(readFileSync(`data/games/${slug}.json`, 'utf8')) as GameDataset
  return { ...d, items: d.items.filter((i) => keep.includes(i.id)) }
}
export const WF = ['soma-prime', 'serration', 'split-chamber', 'hellfire', 'rhino-prime', 'point-strike']

const site = new Map<string, GameDataset>()
/** What the site ships: the catalogue the pages read. */
export function ship(datasets: GameDataset[], builds: SeedBuild[] = [], guides: SeedGuide[] = []) {
  for (const d of datasets) site.set(d.game, d)
  setCatalogue(memorySource([...site.values()], builds, guides))
}
/** An update as it reaches the site: the files change, and the import re-checks community builds. */
export async function publish(db: Db, dataset: GameDataset) {
  const result = await applyDataset(db, dataset)
  ship([dataset])
  return result
}
export async function testDb(): Promise<Db> {
  const db = await openEmbedded()
  await migrate(db)
  await syncCatalog(db)
  site.clear()
  await publish(db, smallDataset('warframe', WF))
  return db
}

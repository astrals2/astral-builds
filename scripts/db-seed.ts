/** Migrates, then loads the catalogue, the datasets, the derived builds and the guides. Safe to run again. */
import { readdirSync, readFileSync } from 'node:fs'
import type { GameDataset } from '../src/core/types'
import { openDb } from '../src/db/client'
import { migrate } from '../src/db/migrate'
import { applyDataset, syncCatalog } from '../src/modules/ingestion'
import { seedBuilds, seedGuides } from '../src/modules/seed'

const json = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
const db = await openDb(), sets = new Map<string, GameDataset>()
await migrate(db); await syncCatalog(db)
for (const f of readdirSync('data/games')) { const d = json(`data/games/${f}`) as GameDataset; sets.set(d.game, d); const r = await applyDataset(db, d); console.log(d.game, r.status, `+${r.added} -${r.removed} ~${r.changed}`) }
await seedBuilds(db, readdirSync('data/builds').flatMap((f) => json(`data/builds/${f}`)), sets); await seedGuides(db, json('data/guides.json'))
console.log((await db.system('select (select count(*)::int from games) games, (select coalesce(sum(live), 0)::int from game_items) items, (select count(*)::int from builds) builds, (select count(*)::int from guides) guides'))[0])
await db.close()

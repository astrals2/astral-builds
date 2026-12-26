/** Migrates, then records the games and data versions that community builds refer to. The site reads the catalogue from files. Safe to run again. */
import { readdirSync, readFileSync } from 'node:fs'
import type { GameDataset } from '../src/core/types'
import { openDb } from '../src/db/client'
import { migrate } from '../src/db/migrate'
import { applyDataset, syncCatalog } from '../src/modules/ingestion'

const json = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
const db = await openDb()
await migrate(db); await syncCatalog(db)
for (const f of readdirSync('data/games')) { const d = json(`data/games/${f}`) as GameDataset; const r = await applyDataset(db, d); console.log(d.game, r.status, `+${r.added} -${r.removed} ~${r.changed}`) }
console.log((await db.system('select (select count(*)::int from games) games, (select coalesce(sum(live), 0)::int from game_items) items'))[0])
await db.close()

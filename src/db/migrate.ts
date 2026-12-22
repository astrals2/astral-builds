import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { packExistingItems } from '@/modules/item-store'
import type { Db, Query } from './client'

/** Work that SQL cannot do, run in the same transaction as the migration it belongs to. */
const AFTER: Record<string, (q: Query) => Promise<void>> = { '0005_game_items.sql': packExistingItems }

/** Split on semicolons that are outside quotes, dollar quotes and comments. */
export function statements(sql: string): string[] {
  const out: string[] = []
  let current = ''
  for (const part of sql.match(/--[^\n]*|\$\$[\s\S]*?\$\$|'(?:[^']|'')*'|;|[^;'$-]+|[-$]/g) ?? []) {
    if (part.startsWith('--')) continue
    if (part === ';') { if (current.trim()) out.push(current.trim()); current = '' } else current += part
  }
  if (current.trim()) out.push(current.trim())
  return out
}

export async function migrate(db: Db, dir = join(process.cwd(), 'src/db/migrations')): Promise<string[]> {
  await db.system('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())')
  const done = new Set((await db.system<{ name: string }>('select name from schema_migrations')).map((r) => r.name)), applied: string[] = []
  for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(name)) continue
    const sql = await readFile(join(dir, name), 'utf8')
    await db.tx(async (q) => { for (const s of statements(sql)) await q(s); await AFTER[name]?.(q); await q('insert into schema_migrations (name) values ($1)', [name]) })
    applied.push(name)
  }
  return applied
}

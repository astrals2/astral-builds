import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { fold, matcher, similarity, wordSimilarity } from '@/core/trigram'
import { openEmbedded, type Db } from '@/db/client'
import { migrate } from '@/db/migrate'
import { applyDataset, syncCatalog } from '@/modules/ingestion'
import { browseItems, getItem } from '@/modules/items'
import { readItems } from '@/modules/item-store'
import { ship, smallDataset, WF } from '../db'

let db: Db
const old = mkdtempSync(join(tmpdir(), 'migrations-'))
beforeAll(async () => {
  for (const f of readdirSync('src/db/migrations').filter((x) => x < '0005')) copyFileSync(join('src/db/migrations', f), join(old, f))
  db = await openEmbedded()
  await migrate(db, old); await syncCatalog(db)
  await db.system(`insert into sources (id, game_slug, name, url, type, licence, reliability, verified_at) values ('old-source', 'warframe', 'Old', 'https://example.test', 'dataset', 'MIT', 'high', now())`)
  await db.system(`insert into game_versions (game_slug, label, adapter_version, checksum, aux) values ('warframe', 'Version 1', '1', 'x', '{}')`)
  await db.system(`insert into items (game_slug, id, kind, name, type, rarity, description, stats, effects, tags, acquisition, source_id, source_url, data, version_id, removed, updated_at)
    select 'warframe', 'kept', 'mod', 'Kept', 'Rifle', null, 'Text', '{"a":1.5}'::jsonb, '["Does <b>this</b>"]'::jsonb, array['x','y'], null, 'old-source', 'https://example.test/k', '{"deep":{"n":[1,2]}}'::jsonb, id, false, '2026-01-02T03:04:05Z'::timestamptz from game_versions
    union all select 'warframe', 'gone', 'mod', 'Gone', null, null, null, '{}'::jsonb, '[]'::jsonb, '{}'::text[], null, null, null, '{}'::jsonb, id, true, '2025-01-02T03:04:05Z'::timestamptz from game_versions`)
  await db.system(`update games set current_version_id = (select id from game_versions) where slug = 'warframe'`)
  await migrate(db)
}, 60_000)
afterAll(async () => { await db.close(); rmSync(old, { recursive: true }) })

it('carries every field of every item over, removed ones included', async () => {
  const { all, live } = await readItems(db.system, 'warframe'), kept = all.get('kept')!, gone = all.get('gone')!
  expect(kept.item).toEqual({ id: 'kept', kind: 'mod', name: 'Kept', type: 'Rifle', description: 'Text', stats: { a: 1.5 }, effects: ['Does <b>this</b>'], tags: ['x', 'y'], sourceUrl: 'https://example.test/k', data: { deep: { n: [1, 2] } } })
  expect(kept).toMatchObject({ at: Date.parse('2026-01-02T03:04:05Z'), source: 'old-source' })
  expect(kept.removed).toBeUndefined()
  expect(gone).toMatchObject({ removed: true, at: Date.parse('2025-01-02T03:04:05Z'), source: null })
  expect(live.map((i) => i.id)).toEqual(['kept'])
})
it('keeps an item that an update removes, with its history, and brings it back', async () => {
  const all = smallDataset('warframe', WF), less = { ...all, items: all.items.filter((i) => i.id !== 'serration') }
  const stored = async (id: string) => (await readItems(db.system, 'warframe')).all.get(id)!
  await applyDataset(db, all)
  expect(await applyDataset(db, less)).toMatchObject({ added: 0, removed: 1, changed: 0 })
  expect(await stored('serration')).toMatchObject({ removed: true, item: { name: 'Serration' } })
  expect(await stored('gone')).toMatchObject({ removed: true })
  expect(await db.system("select change from item_changes where item_id = 'serration' order by id desc limit 1")).toEqual([{ change: 'removed' }])
  expect(await applyDataset(db, all)).toMatchObject({ added: 1, removed: 0 })
  expect((await stored('serration')).removed).toBeUndefined()
  ship([all])
  expect((await getItem(db, 'warframe', 'serration'))!.changes[0]).toMatchObject({ change: 'added' })
})
it('filters, sorts and forgives a typo when browsing', async () => {
  const ids = async (f: object) => browseItems({ game: 'warframe', ...f }).rows.map((i) => i.id)
  expect(await ids({ q: 'SERRAT' })).toEqual(['serration'])
  expect(await ids({ q: 'serraton' })).toContain('serration')
  expect(await ids({ q: '100%_' })).toEqual([])
  expect((await ids({ kind: 'primary' }))).toEqual(['soma-prime'])
  expect(browseItems({ game: 'warframe', page: 99 }).rows).toEqual([])
})
it('scores text as pg_trgm does', async () => {
  for (const [a, b] of [['serraton', 'Serration'], ['soma prme', 'Soma Prime'], ['split', "Split-Chamber's  Edge"], ['épée', 'Épée longue'], ['ab', 'zz'], ['prime soma', 'Soma Prime Riven'], ['aaa', 'aaaa aaa']] as const) {
    const [r] = await db.system<{ s: number; w: number }>('select similarity($1, $2)::float8 s, word_similarity($1, $2)::float8 w', [a, b])
    expect(similarity(a, b), `${a}/${b}`).toBeCloseTo(r!.s, 5)
    expect(wordSimilarity(a, b), `${a}/${b}`).toBeCloseTo(r!.w, 5)
  }
})
it('never rules out a text that would have passed', () => {
  const names = (JSON.parse(readFileSync('data/games/warframe.json', 'utf8')) as { items: { name: string }[] }).items.map((i) => i.name)
  for (const term of ['serraton', 'soma prme', 'prime', 'a', 'épée', 'xqz'])
    for (const n of names) if (similarity(term, n) > 0.3) expect(matcher(term).near(fold(n), 0.3), `${term}/${n}`).toBe(true)
})

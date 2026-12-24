import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Db } from '@/db/client'
import { register } from '@/modules/auth'
import { listed, saveBuild } from '@/modules/builds'
import { facetCounts, buildsWith } from '@/modules/browse'
import { applyDataset } from '@/modules/ingestion'
import { sitemapEntries, sitemapNames, toIndex, toUrlset } from '@/modules/sitemap'
import { getAdapter } from '@/games/registry'
import { smallDataset, testDb } from '../db'

let db: Db, user: Awaited<ReturnType<typeof register>>
const run = <T,>(fn: Parameters<Db['as']>[1]) => db.as(null, fn) as Promise<T>
const names = () => run<string[]>((q) => sitemapNames(q))
const paths = async (n: string) => ((await run<{ path: string }[] | null>((q) => sitemapEntries(q, n))) ?? []).map((e) => e.path)
const save = (game: string, title: string, slots: Record<string, string>, inputs = {}, visibility: 'draft' | 'published' = 'published', category = game === 'warframe' ? 'critical' : 'ability') =>
  saveBuild(db, user, { game, title, category, visibility, config: { slots, inputs } })

beforeAll(async () => {
  db = await testDb()
  user = await register(db, { email: 'ana@example.test', password: 'correct horse battery', handle: 'ana', displayName: 'Ana' })
})
afterAll(() => db.close())

describe('sitemaps', () => {
  it('has one file for the builds and one for the items of each open game', async () => {
    await save('warframe', 'Soma one', { weapon: 'soma-prime', 'mod-1': 'serration' })
    expect(await names()).toEqual(expect.arrayContaining(['pages', 'games', 'browse', 'guides', 'items-warframe', 'builds-warframe']))
    expect((await names()).some((n) => n.includes('deepwoken'))).toBe(false)
  })
  it('lists a published build and never a draft, a hidden or an outdated one', async () => {
    const [open, draft, hidden, old] = [await save('warframe', 'Open build', { weapon: 'soma-prime' }), await save('warframe', 'Draft build', { weapon: 'soma-prime' }, {}, 'draft'), await save('warframe', 'Hidden build', { weapon: 'soma-prime' }), await save('warframe', 'Old build', { weapon: 'soma-prime' })]
    await db.system(`update builds set visibility = 'hidden' where id = $1`, [hidden.id]); await db.system(`update builds set freshness = 'outdated' where id = $1`, [old.id])
    const list = await paths('builds-warframe')
    expect(list).toContain(`/games/warframe/builds/${open.slug}`)
    for (const b of [draft, hidden, old]) expect(list).not.toContain(`/games/warframe/builds/${b.slug}`)
    expect(listed({ visibility: 'published', freshness: 'outdated' })).toBe(false)
  })
  it('takes in a new game, its class pages and its builds with no other change', async () => {
    expect(await names()).not.toContain('builds-destiny-2')
    await applyDataset(db, smallDataset('destiny-2', ['travelers-chosen', 'hunters-trance']))
    expect(await names()).not.toContain('builds-destiny-2')
    const gun = { kinetic: 'travelers-chosen' }
    await save('destiny-2', 'Hunter one', gun, { class: 'Hunter', subclass: 'Void' }); await save('destiny-2', 'Hunter two', gun, { class: 'Hunter', subclass: 'Solar' }); await save('destiny-2', 'Titan one', gun, { class: 'Titan', subclass: 'Void' })
    expect(await names()).toContain('builds-destiny-2')
    expect(await paths('games')).toContain('/games/destiny-2')
    const browse = await paths('browse')
    expect(browse).toContain('/games/destiny-2/builds/class/hunter')
    // One build is not a list, and a value that covers the whole game repeats it.
    expect(browse).not.toContain('/games/destiny-2/builds/class/titan')
    expect(browse).not.toContain('/games/destiny-2/builds/category/ability')
  })
  it('counts and finds the builds of a value', async () => {
    const a = getAdapter('destiny-2')!, counts = await run<Awaited<ReturnType<typeof facetCounts>>>((q) => facetCounts(q, a))
    expect(counts.total).toBe(3); expect(counts.of('class', 'Hunter')).toBe(2)
    const rows = await run<Awaited<ReturnType<typeof buildsWith>>>((q) => buildsWith(q, 'destiny-2', { id: 'class', from: 'inputs' }, 'Hunter'))
    expect(rows.map((r) => r.title)).toEqual(['Hunter one', 'Hunter two'])
  })
  it('leaves out items that have only numbers and no build', async () => {
    const list = await paths('items-warframe')
    expect(list).toContain('/games/warframe/items/soma-prime')
    expect(await run((q) => sitemapEntries(q, 'items-nope'))).toBeNull()
    expect(await run((q) => sitemapEntries(q, 'items-warframe_9'))).toBeNull()
  })
  it('dates an item only when its data really changed', async () => {
    const of = async () => (await run<{ path: string; at?: Date }[]>((q) => sitemapEntries(q, 'items-warframe'))).find((e) => e.path.endsWith('/soma-prime'))!
    expect((await of()).at).toBeUndefined()
    const d = smallDataset('warframe', ['soma-prime', 'serration']), items = d.items.map((i) => (i.id === 'soma-prime' ? { ...i, effects: [...i.effects, 'Something new'] } : i))
    await applyDataset(db, { ...d, items })
    expect((await of()).at).toBeInstanceOf(Date)
    expect((await run<{ path: string; at?: Date }[]>((q) => sitemapEntries(q, 'items-warframe'))).find((e) => e.path.endsWith('/serration'))?.at).toBeUndefined()
  })
})
describe('sitemap XML', () => {
  const at = new Date('2026-12-20T10:00:00Z')
  it('gives three languages to translated pages and only English to the rest', () => {
    const xml = toUrlset([{ path: '/games', at }, { path: '/games/x/items/a', english: true }], 'https://a.test')
    expect(xml.match(/<loc>/g)).toHaveLength(4)
    expect(xml).toContain('<loc>https://a.test/pt-br/games</loc><lastmod>2026-12-20T10:00:00.000Z</lastmod>')
    expect(xml).toContain('hreflang="x-default" href="https://a.test/games"')
    expect(xml).toContain('<url><loc>https://a.test/games/x/items/a</loc></url>')
  })
  it('escapes what XML reserves', () => { expect(toUrlset([{ path: '/a&b', english: true }], 'https://a.test')).toContain('/a&amp;b') })
  it('names each file in the index', () => { expect(toIndex(['games'], 'https://a.test')).toContain('<sitemap><loc>https://a.test/sitemaps/games.xml</loc></sitemap>') })
})

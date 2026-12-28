import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Db } from '@/db/client'
import type { SeedBuild } from '@/modules/catalogue'
import { getBuild, listBuilds } from '@/modules/builds'
import { getItem } from '@/modules/items'
import { sitemapEntries, sitemapNames } from '@/modules/sitemap'
import { ship, smallDataset, WF } from '../db'

const shipped: SeedBuild = { game: 'warframe', slug: 'shipped', title: 'Shipped Soma', category: 'critical', difficulty: 1, summary: 'From the files', guide: 'Guide', config: { slots: { weapon: 'soma-prime', 'mod-1': 'serration' }, inputs: {} }, method: {} }
/** Records every statement; each one fails as Neon does over its transfer quota. */
function spy() {
  const asked: string[] = []
  const fail = async (text = '') => { asked.push(text); throw Object.assign(new Error('quota'), { code: '53000' }) }
  const db = { system: fail, tx: () => fail('tx'), as: () => fail('as'), close: async () => {} } as unknown as Db
  return { db, asked }
}
beforeAll(() => ship([smallDataset('warframe', WF)], [shipped]))
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); vi.resetModules() })

describe('public pages without the database', () => {
  it('asks nothing when the database is switched off', async () => {
    vi.stubEnv('DATABASE_OFF', '1')
    const { db, asked } = spy()
    expect((await listBuilds(db, null, { game: 'warframe', catalogueOnly: true })).total).toBe(1)
    expect(await getBuild(db, null, 'warframe', 'shipped')).not.toBeNull()
    expect(await getBuild(db, null, 'warframe', 'community-one')).toBeNull()
    expect((await getItem(db, 'warframe', 'serration', { catalogueOnly: true }))!.usedBy).toHaveLength(1)
    await sitemapNames(db, { catalogueOnly: true })
    expect((await sitemapEntries(db, 'items-warframe', { catalogueOnly: true }))!.length).toBeGreaterThan(0)
    expect(asked).toEqual([])
  })
  it('never reads community builds or item history for a catalogue page', async () => {
    const asked: string[] = []
    const db = { system: async (text: string) => { asked.push(text); return [] }, as: async () => { asked.push('as'); return [] } } as unknown as Db
    await listBuilds(db, null, { game: 'warframe', catalogueOnly: true })
    await getItem(db, 'warframe', 'serration', { catalogueOnly: true })
    await sitemapEntries(db, 'items-warframe', { catalogueOnly: true })
    expect(asked.filter((q) => q === 'as' || /item_changes/.test(q))).toEqual([])
  })
  it('lists community builds in the sitemap while the database answers, and only then', async () => {
    const row = { game: 'warframe', slug: 'mine-abc', updatedAt: new Date(), freshness: 'current', visibility: 'published' }
    const up = { system: async () => [], as: async () => [row] } as unknown as Db
    const paths = async (db: Db) => (await sitemapEntries(db, 'builds-warframe', { catalogueOnly: true }))!.map((e) => e.path)
    expect(await paths(up)).toContain('/games/warframe/builds/mine-abc')
    vi.stubEnv('DATABASE_OFF', '1')
    expect(await paths(up)).toEqual(['/games/warframe/builds/shipped'])
  })
  it('leaves a quota-blocked database alone for ten minutes, other failures for thirty seconds', async () => {
    vi.useFakeTimers(); vi.resetModules()
    const { optional, unavailable } = await import('@/db/optional')
    let reads = 0
    const quota = async () => { reads++; throw Object.assign(new Error('quota'), { code: '53000' }) }
    await optional(quota, null); vi.advanceTimersByTime(9 * 60_000); await optional(quota, null)
    expect([reads, unavailable()]).toEqual([1, true])
    vi.advanceTimersByTime(61_000); await optional(quota, null)
    expect(reads).toBe(2)
    vi.advanceTimersByTime(601_000)
    await optional(async () => { throw new Error('blip') }, null); vi.advanceTimersByTime(31_000)
    expect(unavailable()).toBe(false)
  })
  it('keeps the builds listed in data/hidden.json hidden with no database at all', async () => {
    vi.resetModules()
    vi.doMock('../../data/hidden.json', () => ({ default: ['warframe/shipped'] }))
    vi.stubEnv('DATABASE_OFF', '1')
    const { setCatalogue, memorySource } = await import('@/modules/catalogue')
    setCatalogue(memorySource([smallDataset('warframe', WF)], [shipped]))
    const { publicBuilds, platformBuild, marks } = await import('@/modules/public-builds')
    const { db } = spy()
    expect(await publicBuilds(db, 'warframe', true)).toEqual([])
    expect(platformBuild('warframe', 'shipped', (await marks(db, 'warframe')).get('warframe/shipped'))).toBeNull()
    vi.doUnmock('../../data/hidden.json')
  })
})

describe('/api/track', () => {
  const call = async () => {
    const db = vi.fn()
    vi.doMock('@/server/db', () => ({ getDb: db }))
    vi.doMock('@/server/session', () => ({ sameOrigin: () => true, visitorKey: async () => 'v' }))
    const { POST } = await import('@/app/api/track/route')
    const res = await POST(new Request('http://x/api/track', { method: 'POST', body: JSON.stringify({ event: 'game_view', subject: 'warframe' }) }))
    return { status: res.status, db }
  }
  it.each([['NEXT_PUBLIC_ANALYTICS', 'off'], ['DATABASE_OFF', '1']])('does nothing when %s=%s', async (name, value) => {
    vi.resetModules(); vi.stubEnv(name, value)
    const { status, db } = await call()
    expect(status).toBe(204); expect(db).not.toHaveBeenCalled()
  })
})

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Db } from '@/db/client'
import { statements } from '@/db/migrate'
import { authenticate, createSession, deleteAccount, renewSession, readSession, register, endSession, type SessionUser } from '@/modules/auth'
import { deleteBuild, forkBuild, getBuild, listBuilds, restoreRevision, saveBuild } from '@/modules/builds'
import { addComment, listComments, myBuildState, rateBuild, reportTarget, toggleFavorite, toggleFollow } from '@/modules/community'
import type { SeedBuild } from '@/modules/catalogue'
import { hideBuild, hideComment, listReports, saveGuide, setSuspended, resolveReport, setRole, verifyBuild } from '@/modules/admin'
import { search } from '@/modules/search'
import { listGuides } from '@/modules/content'
import { listGames } from '@/modules/items'
import { hitLimit } from '@/modules/rate-limit'
import { catalog } from '@/games/catalog'
import { publish, ship, smallDataset, testDb, WF } from '../db'

let db: Db, ana: SessionUser, bruno: SessionUser, admin: SessionUser
const draft = (over = {}) => ({ game: 'warframe', title: 'Soma crit rifle', summary: 'Test', guide: '', category: 'critical', difficulty: 2, visibility: 'published' as const,
  config: { slots: { weapon: 'soma-prime', 'mod-1': 'serration' }, inputs: {} }, note: '', ...over })

beforeAll(async () => {
  db = await testDb()
  const make = async (n: string) => (await register(db, { email: `${n}@example.test`, password: 'correct horse battery', handle: n, displayName: n }))
  ana = await make('ana'); bruno = await make('bruno'); admin = await make('admin_user')
  await db.system(`update users set role = 'admin' where id = $1`, [admin.id])
  admin = { ...admin, role: 'admin' }
})
afterAll(() => db.close())

describe('migrations', () => {
  it('splits SQL without breaking dollar quotes, strings or comments', () => {
    expect(statements(`select ';'; -- a; b\ndo $$ begin x; end $$; select 1 - 2`)).toEqual([`select ';'`, 'do $$ begin x; end $$', 'select 1 - 2'])
  })
})

describe('catalogue', () => {
  it('keeps the 100 games of the brief or more, with unique slugs', () => {
    expect(catalog.length).toBeGreaterThanOrEqual(100)
    expect(new Set(catalog.map((g) => g.slug)).size).toBe(catalog.length)
  })
})

describe('auth', () => {
  it('accepts the right password only', async () => {
    expect((await authenticate(db, 'ANA@example.test ', 'correct horse battery'))?.id).toBe(ana.id)
    expect(await authenticate(db, 'ana@example.test', 'wrong password!!')).toBeNull()
    expect(await authenticate(db, 'nobody@example.test', 'correct horse battery')).toBeNull()
  })
  it('never stores the password or the session token in clear', async () => {
    const token = await createSession(db, ana.id)
    const [u] = await db.system<{ password_hash: string }>('select password_hash from users where id = $1', [ana.id])
    expect(u!.password_hash).not.toContain('correct horse')
    expect(await db.system('select 1 from sessions where token_hash = $1', [token])).toEqual([])
    expect((await readSession(db, token))?.handle).toBe('ana')
    await endSession(db, token)
    expect(await readSession(db, token)).toBeNull()
  })
  it('renews a session in use, so it only ends after a year away', async () => {
    const token = await createSession(db, ana.id), left = async () => (await db.system<{ days: number }>(`select extract(epoch from expires_at - now())::float / 86400 as days from sessions where user_id = $1 order by expires_at desc limit 1`, [ana.id]))[0]!.days
    await db.system(`update sessions set expires_at = now() + interval '2 days' where user_id = $1`, [ana.id])
    expect(await renewSession(db, token)).toBe(true)
    expect(await left()).toBeGreaterThan(364)
    // Nothing to write again the same day.
    expect(await renewSession(db, token)).toBe(false)
    await endSession(db, token)
  })
  it('ignores expired sessions and suspended accounts', async () => {
    const token = await createSession(db, bruno.id)
    await db.system(`update users set suspended = true where id = $1`, [bruno.id])
    expect(await readSession(db, token)).toBeNull()
    await db.system(`update users set suspended = false where id = $1`, [bruno.id])
    await db.system(`update sessions set expires_at = now() - interval '1 second'`)
    expect(await readSession(db, token)).toBeNull()
  })
  it('rejects weak passwords and duplicate accounts', async () => {
    await expect(register(db, { email: 'x@example.test', password: 'short', handle: 'xxx', displayName: 'x' })).rejects.toThrow(/12/)
    await expect(register(db, { email: 'ana@example.test', password: 'correct horse battery', handle: 'other', displayName: 'x' })).rejects.toThrow(/already/i)
  })
})

describe('builds', () => {
  it('mixes games in the random order, and keeps that order for the same seed', async () => {
    for (const title of ['Mixed one', 'Mixed two', 'Mixed three']) await saveBuild(db, ana, draft({ title }))
    // A second game's builds, copied: only the game differs.
    await db.system(`insert into builds (visibility, title, summary, guide, category, difficulty, config, metrics, version_id, adapter_version, game_slug, slug, author_id, updated_at)
      select visibility, title, summary, guide, category, difficulty, config, metrics, version_id, adapter_version, 'elden-ring', 'copy-' || slug, author_id, now() - interval '1 year' from builds where title like 'Mixed %'`)
    const order = async (seed: string) => (await listBuilds(db, null, { sort: 'mixed', seed })).rows.map((b) => b.slug)
    const first = (await listBuilds(db, null, { sort: 'mixed', seed: 'abc' })).rows.slice(0, 2).map((b) => b.game)
    expect(first.sort()).toEqual(['elden-ring', 'warframe'])
    expect(await order('abc')).toEqual(await order('abc'))
    expect(await order('abc')).not.toEqual(await order('zzz'))
  })
  it('gives each listed build its first equipped items, in the order of the slots', async () => {
    const { slug } = await saveBuild(db, ana, draft({ title: 'Preview order', config: { slots: { 'mod-1': 'serration', weapon: 'soma-prime' }, inputs: {} } }))
    const row = (await listBuilds(db, null, { game: 'warframe' })).rows.find((b) => b.slug === slug)!
    expect(row.preview).toEqual([{ id: 'soma-prime', kind: 'primary', name: 'Soma Prime' }, { id: 'serration', kind: 'mod', name: 'Serration' }])
  })
  it('recalculates metrics on the server and records the version', async () => {
    const { slug } = await saveBuild(db, ana, { ...draft(), metrics: { burst_dps: 9e9 } } as never)
    const b = (await getBuild(db, null, 'warframe', slug))!
    expect(b.metrics.burst_dps).toBeCloseTo(12 * 2.65 * 1.6 * 15, 1)
    expect(b.origin).toBe('community'); expect(b.freshness).toBe('current'); expect(b.versionLabel).toContain('warframe-items')
  })
  it('refuses to publish an invalid build but keeps it as a draft', async () => {
    const bad = draft({ config: { slots: { weapon: 'soma-prime', 'mod-1': 'serration', 'mod-2': 'serration' }, inputs: {} } })
    await expect(saveBuild(db, ana, bad)).rejects.toThrow(/twice/)
    expect((await saveBuild(db, ana, { ...bad, visibility: 'draft' })).slug).toBeTruthy()
  })
  it('hides drafts from everyone else', async () => {
    const { slug } = await saveBuild(db, ana, draft({ title: 'Secret draft', visibility: 'draft' }))
    expect(await getBuild(db, null, 'warframe', slug)).toBeNull()
    expect(await getBuild(db, bruno.id, 'warframe', slug)).toBeNull()
    expect(await getBuild(db, ana.id, 'warframe', slug)).not.toBeNull()
    expect((await listBuilds(db, null, { game: 'warframe' })).rows.some((b) => b.slug === slug)).toBe(false)
  })
  it('keeps history, restores it, and blocks other editors', async () => {
    const { id, slug } = await saveBuild(db, ana, draft({ title: 'History test' }))
    await saveBuild(db, ana, draft({ id, title: 'History test v2', config: { slots: { weapon: 'soma-prime' }, inputs: {} } }))
    expect((await getBuild(db, ana.id, 'warframe', slug))!.revision).toBe(2)
    await expect(saveBuild(db, bruno, draft({ id, title: 'Hijacked' }))).rejects.toThrow()
    await restoreRevision(db, ana, id, 1)
    const b = (await getBuild(db, ana.id, 'warframe', slug))!
    expect([b.title, b.revision, b.config.slots['mod-1']]).toEqual(['History test', 3, 'serration'])
    await expect(deleteBuild(db, bruno, id)).rejects.toThrow()
  })
  it('forks with attribution', async () => {
    const { slug } = await saveBuild(db, ana, draft({ title: 'Fork me' }))
    const f = await forkBuild(db, bruno, 'warframe', slug)
    const b = (await getBuild(db, bruno.id, 'warframe', f.slug))!
    expect(b.authorHandle).toBe('bruno'); expect(b.forkedFrom?.slug).toBe(slug); expect(b.visibility).toBe('draft')
  })
})

describe('row level security', () => {
  it('stops direct tampering even when application checks are bypassed', async () => {
    const { id } = await saveBuild(db, ana, draft({ title: 'RLS target' }))
    expect(await db.as(bruno.id, (q) => q(`update builds set title = 'pwned' where id = $1 returning id`, [id]))).toEqual([])
    await expect(db.as(ana.id, (q) => q(`update builds set origin = 'verified' where id = $1`, [id]))).rejects.toThrow(/permission denied/)
    await expect(db.as(ana.id, (q) => q('select * from users'))).rejects.toThrow(/permission denied/)
    await expect(db.as(null, (q) => q('select * from sessions'))).rejects.toThrow(/permission denied/)
    await expect(db.as(bruno.id, (q) => q('insert into comments (build_id, user_id, body) values ($1, $2, $3)', [id, ana.id, 'forged']))).rejects.toThrow(/row-level security/)
    await expect(db.as(ana.id, (q) => q(`update profiles set reputation = 999 where user_id = $1`, [ana.id]))).rejects.toThrow(/permission denied/)
  })
})

describe('community', () => {
  it('rates once per user and never your own build', async () => {
    const { id, slug } = await saveBuild(db, ana, draft({ title: 'Rate me' }))
    await rateBuild(db, bruno, id, 5); await rateBuild(db, bruno, id, 3)
    const b = (await getBuild(db, null, 'warframe', slug))!
    expect([b.ratingCount, b.ratingAverage]).toEqual([1, 3])
    await expect(rateBuild(db, ana, id, 5)).rejects.toThrow()
  })
  it('favourites, follows, comments and notifies', async () => {
    const { id } = await saveBuild(db, ana, draft({ title: 'Social' }))
    expect(await toggleFavorite(db, bruno, id)).toBe(true); expect(await toggleFavorite(db, bruno, id)).toBe(false)
    expect(await toggleFollow(db, bruno, 'ana')).toBe(true)
    await expect(toggleFollow(db, ana, 'ana')).rejects.toThrow()
    await addComment(db, bruno, id, '<script>alert(1)</script> nice')
    expect(await db.system('select 1 from notifications where user_id = $1 and kind = $2', [ana.id, 'comment'])).toHaveLength(1)
  })
})

describe('moderation', () => {
  it('requires a role, logs the action and changes visibility', async () => {
    const { id, slug } = await saveBuild(db, ana, draft({ title: 'Moderate me' }))
    await expect(hideBuild(db, bruno, id, 'no')).rejects.toThrow(/permission/i)
    await expect(verifyBuild(db, bruno, id)).rejects.toThrow(/permission/i)
    await verifyBuild(db, admin, id)
    expect((await getBuild(db, null, 'warframe', slug))!.origin).toBe('verified')
    // Editing a verified build removes the badge, because nobody has checked the new content.
    await saveBuild(db, ana, draft({ id, title: 'Moderate me again' }))
    expect((await getBuild(db, null, 'warframe', slug))!.origin).toBe('community')
    await hideBuild(db, admin, id, 'spam')
    expect(await getBuild(db, null, 'warframe', slug)).toBeNull()
    await expect(saveBuild(db, ana, draft({ id }))).rejects.toThrow()
    expect((await db.system('select action from audit_logs where target = $1', [id])).length).toBe(2)
  })
  it('handles reports and comments', async () => {
    const { id } = await saveBuild(db, ana, draft({ title: 'Reported' }))
    await reportTarget(db, null, { type: 'build', id, reason: 'incorrect', details: 'Wrong mod values' })
    const open = await listReports(db, admin)
    expect(open.some((r) => r.target_id === id)).toBe(true)
    await resolveReport(db, admin, open[0]!.id, 'resolved', 'fixed')
    const c = await addComment(db, bruno, id, 'bad words')
    await hideComment(db, admin, c)
    expect((await db.as(null, (q) => q('select 1 from comments where id = $1', [c])))).toEqual([])
  })
  it('lets only admins change roles, and never lets the last admin demote themselves', async () => {
    await setRole(db, admin, 'bruno', 'moderator')
    await expect(setRole(db, { ...bruno, role: 'moderator' }, 'ana', 'admin')).rejects.toThrow(/permission/i)
    await expect(setRole(db, admin, 'admin_user', 'user')).rejects.toThrow(/last admin/i)
    await setRole(db, admin, 'bruno', 'user')
  })
  it('keeps contributors away from published guides and other people\'s drafts', async () => {
    await setRole(db, admin, 'bruno', 'contributor')
    const g = { game: 'warframe', slug: 'live-guide', title: 'Live guide', summary: 'A summary', stage: 'early' as const, body: 'A body that is long enough.', published: true }
    await saveGuide(db, admin, g)
    await expect(saveGuide(db, bruno, { ...g, title: 'Taken over', published: false })).rejects.toThrow(/moderator/i)
    expect((await db.system("select title, published from guides where slug = 'live-guide'"))[0]).toEqual({ title: 'Live guide', published: true })
    await saveGuide(db, bruno, { ...g, slug: 'own-draft', published: false }); await saveGuide(db, bruno, { ...g, slug: 'own-draft', title: 'Second try', published: false })
    expect((await db.system("select title from guides where slug = 'own-draft'"))[0]).toEqual({ title: 'Second try' })
    await setRole(db, admin, 'bruno', 'user')
  })
})

describe('patches', () => {
  it('records changes and flags only builds whose numbers moved', async () => {
    const hit = await saveBuild(db, ana, draft({ title: 'Uses Serration' })), miss = await saveBuild(db, ana, draft({ title: 'No Serration', config: { slots: { weapon: 'soma-prime' }, inputs: {} } }))
    const next = smallDataset('warframe', WF)
    next.version = 'nerf test'; next.items = next.items.map((i) => (i.id === 'serration' ? { ...i, effects: ['+100% Damage'] } : i))
    const r = await publish(db, next)
    expect(r.changed).toBe(1)
    expect((await getBuild(db, null, 'warframe', hit.slug))!.freshness).toBe('awaiting_review')
    expect((await getBuild(db, null, 'warframe', miss.slug))!.freshness).toBe('current')
    expect(await db.system('select 1 from notifications where user_id = $1 and kind = $2', [ana.id, 'patch'])).not.toHaveLength(0)
    expect((await publish(db, next)).status).toBe('unchanged')
  })
  it('marks builds outdated when an item is removed', async () => {
    const b = await saveBuild(db, ana, draft({ title: 'Uses Point Strike', config: { slots: { weapon: 'soma-prime', 'mod-1': 'point-strike' }, inputs: {} } }))
    await publish(db, { ...smallDataset('warframe', WF.filter((i) => i !== 'point-strike')), version: 'removal test' })
    expect((await getBuild(db, null, 'warframe', b.slug))!.freshness).toBe('outdated')
    // A later import neither softens the status nor writes to the author again.
    const told = async () => (await db.system('select 1 from notifications where user_id = $1', [ana.id])).length, before = await told()
    const again = smallDataset('warframe', WF.filter((i) => i !== 'point-strike'))
    await publish(db, { ...again, version: 'later', items: again.items.map((i) => (i.id === 'hellfire' ? { ...i, description: 'New text' } : i)) })
    expect((await getBuild(db, null, 'warframe', b.slug))!.freshness).toBe('outdated')
    expect(await told()).toBe(before)
    await expect(verifyBuild(db, admin, b.id)).rejects.toThrow(/no longer|do not exist/i)
  })
  it('asks for a review when an equipped item changes, even if no number moves', async () => {
    const b = await saveBuild(db, ana, draft({ title: 'Has Rhino', config: { slots: { weapon: 'soma-prime', warframe: 'rhino-prime' }, inputs: {} } })), set = smallDataset('warframe', WF.filter((i) => i !== 'point-strike'))
    await publish(db, { ...set, version: 'rework', items: set.items.map((i) => (i.id === 'rhino-prime' ? { ...i, effects: ['Reworked ability'] } : i)) })
    expect((await getBuild(db, null, 'warframe', b.slug))!).toMatchObject({ freshness: 'awaiting_review' })
    // Marking it as current recalculates it on the live version.
    await db.system(`update builds set metrics = '{}', version_id = (select min(id) from game_versions where game_slug = 'warframe') where id = $1`, [b.id])
    await verifyBuild(db, admin, b.id)
    const [row] = await db.system<{ live: boolean; dps: number; freshness: string }>(`select b.version_id = g.current_version_id as live, (b.metrics->>'burst_dps')::float8 as dps, b.freshness from builds b join games g on g.slug = b.game_slug where b.id = $1`, [b.id])
    expect(row).toMatchObject({ live: true, freshness: 'current' }); expect(row!.dps).toBeGreaterThan(0)
  })
})

describe('search', () => {
  it('tolerates typos and finds aliases', async () => {
    ship([smallDataset('warframe', WF)])
    expect((await search(db, 'serraton')).some((r) => r.type === 'item' && r.title === 'Serration')).toBe(true)
    expect((await search(db, 'warfrme')).some((r) => r.type === 'game' && r.title === 'Warframe')).toBe(true)
    // A game with no data yet is not offered.
    expect((await search(db, 'poe2')).some((r) => r.type === 'game')).toBe(false)
    expect(await search(db, "'; drop table users; --")).toBeInstanceOf(Array)
    expect(await search(db, ' ')).toEqual([])
  })
})

describe('rate limiting', () => {
  it('allows up to the limit in a window', async () => {
    const r = []
    for (let i = 0; i < 4; i++) r.push(await hitLimit(db, 'test:key', 3, 3600))
    expect(r).toEqual([true, true, true, false])
  })
})

describe('privacy', () => {
  it('hides the comments of a build that is no longer public', async () => {
    const b = await saveBuild(db, ana, draft({ title: 'Goes back to draft' }))
    await addComment(db, bruno, b.id, 'Visible for now')
    expect(await listComments(db, null, b.id)).toHaveLength(1)
    await saveBuild(db, ana, draft({ id: b.id, title: 'Goes back to draft', visibility: 'draft' }))
    expect(await listComments(db, null, b.id)).toHaveLength(0)
  })
  it('leaves no name or address behind after an account is deleted', async () => {
    const zed = await register(db, { email: 'zed.secret@example.test', password: 'correct horse battery', handle: 'zed_secret', displayName: 'Zed Secret' })
    await toggleFollow(db, bruno, 'zed_secret'); const b = await saveBuild(db, zed, draft({ title: 'Farewell' }))
    const other = await saveBuild(db, ana, draft({ title: 'Commented' })); await addComment(db, zed, other.id, 'hello')
    await setSuspended(db, admin, 'zed_secret', true); await setSuspended(db, admin, 'zed_secret', false)
    expect(b.id).toBeTruthy()
    await deleteAccount(db, zed, 'correct horse battery')
    const tables = await db.system<{ t: string }>("select table_name t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'")
    for (const { t } of tables) expect(await db.system(`select 1 from "${t}" x where x::text ~* 'zed.?secret'`), t).toEqual([])
  })
  it('clears old rate limit rows, whoever they belong to', async () => {
    await hitLimit(db, 'old:key', 3, 60); await db.system("update rate_limits set expires_at = now() - interval '1 hour' where key = 'old:key'")
    await hitLimit(db, 'new:key', 3, 60)
    expect(await db.system("select 1 from rate_limits where key = 'old:key'")).toEqual([])
  })
})

describe('platform builds come with the site', () => {
  const shipped: SeedBuild = { game: 'warframe', slug: 'shipped', title: 'Shipped Soma', category: 'critical', difficulty: 1, summary: 'From the files', guide: 'Guide text', config: { slots: { weapon: 'soma-prime', 'mod-1': 'serration' }, inputs: {} }, method: { objective: 'burst_dps' } }
  const rows = () => db.system("select id from builds where slug = 'shipped'")
  beforeAll(() => ship([smallDataset('warframe', WF)], [shipped]))

  it('lists and opens them with no row in the database', async () => {
    expect((await listBuilds(db, null, { game: 'warframe', q: 'shipped' })).rows.map((b) => b.slug)).toEqual(['shipped'])
    const b = (await getBuild(db, null, 'warframe', 'shipped'))!
    expect(b).toMatchObject({ origin: 'platform', guide: 'Guide text', authorId: null })
    expect(b.metrics.burst_dps).toBeGreaterThan(0)
    expect(b.preview?.map((i) => i.name)).toEqual(['Soma Prime', 'Serration'])
    expect((await search(db, 'Shipped Soma')).some((r) => r.type === 'build')).toBe(true)
    expect(await listComments(db, null, b.id)).toEqual([])
    expect(await myBuildState(db, bruno, b.id)).toMatchObject({ favorite: false, score: null })
    expect(await rows()).toEqual([])
  })
  it('adds the row when someone first uses one, and shows the rating on it', async () => {
    const { id } = (await getBuild(db, null, 'warframe', 'shipped'))!
    await rateBuild(db, bruno, id, 4)
    expect(await toggleFavorite(db, ana, id)).toBe(true)
    await addComment(db, bruno, id, 'Works well')
    expect(await rows()).toHaveLength(1)
    expect(await getBuild(db, null, 'warframe', 'shipped')).toMatchObject({ id, ratingAverage: 4, ratingCount: 1 })
    expect(await listComments(db, null, id)).toHaveLength(1)
    expect((await myBuildState(db, ana, id)).favorite).toBe(true)
    expect((await listBuilds(db, ana.id, { favoritesOf: ana.id })).rows.map((b) => b.slug)).toContain('shipped')
    // Once, however many times it is listed.
    expect((await listBuilds(db, null, { game: 'warframe', q: 'shipped' })).total).toBe(1)
  })
  it('copies one, and hides one a moderator removes', async () => {
    const copy = await forkBuild(db, bruno, 'warframe', 'shipped')
    expect((await getBuild(db, bruno.id, 'warframe', copy.slug))!.forkedFrom?.slug).toBe('shipped')
    await hideBuild(db, admin, (await getBuild(db, null, 'warframe', 'shipped'))!.id, 'wrong numbers')
    expect(await getBuild(db, null, 'warframe', 'shipped')).toBeNull()
    expect((await listBuilds(db, null, { game: 'warframe', q: 'shipped' })).total).toBe(0)
  })
  it('when the database does not answer, keeps the catalogue and leaves what a moderator hid hidden', async () => {
    const down = async () => { throw new Error('exceeded the data transfer quota') }
    const broken = { system: down, tx: down, as: down, close: down } as unknown as Db
    ship([smallDataset('warframe', WF)], [shipped, { ...shipped, slug: 'other', title: 'Shipped Other' }])
    expect((await listBuilds(broken, null, { game: 'warframe', q: 'shipped' })).rows.map((b) => b.slug)).toEqual(['other'])
    expect(await getBuild(broken, null, 'warframe', 'shipped')).toBeNull()
    expect(await getBuild(broken, null, 'warframe', 'other')).toMatchObject({ title: 'Shipped Other', ratingCount: 0 })
    // A community build is simply absent, not an error.
    expect(await getBuild(broken, null, 'warframe', 'somebody-elses')).toBeNull()
    expect((await search(broken, 'Shipped Other')).map((r) => r.type)).toContain('build')
    expect(await listGuides(broken, 'warframe')).toEqual([])
    expect(listGames().find((g) => g.slug === 'warframe')).toMatchObject({ builds: 2 })
  })
})

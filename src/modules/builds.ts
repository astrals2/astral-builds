import { z } from 'zod'
import { createHash } from 'node:crypto'
import { evaluate, sanitizeConfig } from '@/core/engine'
import { UserError } from '@/core/errors'
import type { BuildConfig } from '@/core/types'
import type { Db } from '@/db/client'
import { optional } from '@/db/optional'
import { getAdapter } from '@/games/registry'
export { listed, LISTED } from './listed'
import type { SessionUser } from './auth'
import { writtenBuild } from './catalogue'
import { calcData } from './items'
import { ensureGame, marks, platformBuild, previewOf, publicBuilds, rowId, type PublicBuild } from './public-builds'

export const buildInput = z.object({
  id: z.uuid().optional(), game: z.string().max(80), title: z.string().trim().min(3, 'Give the build a title of at least 3 characters.').max(100), summary: z.string().trim().max(300).default(''),
  guide: z.string().trim().max(20_000).default(''), category: z.string().max(60), difficulty: z.number().int().min(1).max(5).nullable().default(null), visibility: z.enum(['draft', 'published']),
  config: z.object({ slots: z.record(z.string(), z.string().nullable()), inputs: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])) }), note: z.string().trim().max(200).default(''),
})
export type BuildInput = z.input<typeof buildInput>

export interface BuildCard {
  id: string; game: string; gameName: string; slug: string; title: string; summary: string; category: string; origin: 'platform' | 'verified' | 'community'; freshness: string; difficulty: number | null
  authorHandle: string | null; authorName: string | null; ratingAverage: number | null; ratingCount: number; favorites: number; versionLabel: string; updatedAt: Date; metrics: Record<string, number | null>; visibility: string
  /** First equipped items, for lists. Only `listBuilds` fills it. */
  preview?: { id: string; name: string; kind: string }[]
}
export interface BuildDetail extends BuildCard {
  authorId: string | null; guide: string; config: BuildConfig; freshnessNote: string; adapterVersion: string; revision: number; createdAt: Date; verifiedAt: Date | null
  method: { objective: string; exhaustive: boolean; evaluations: number; steps: string[] } | null; forkedFrom: { slug: string; title: string } | null
}
const CARD = `b.id, b.game_slug as game, g.name as "gameName", b.slug, b.title, b.summary, b.category, b.origin, b.freshness, b.difficulty, b.visibility, p.handle as "authorHandle", p.display_name as "authorName",
  r.average as "ratingAverage", coalesce(r.count, 0) as "ratingCount", v.label as "versionLabel", b.updated_at as "updatedAt", b.metrics`
const FROM = `from builds b join games g on g.slug = b.game_slug join game_versions v on v.id = b.version_id left join profiles p on p.user_id = b.author_id
  left join lateral (select avg(score)::float as average, count(*)::int as count from ratings where build_id = b.id) r on true`

export interface BuildFilter { game?: string; category?: string; origin?: string; freshness?: string; author?: string; q?: string; sort?: 'recent' | 'rating' | 'mixed'; seed?: string; page?: number; ids?: string[]; catalogueOnly?: boolean; mine?: boolean; favoritesOf?: string; collection?: string }
const PER_PAGE = 30
const md5 = (s: string) => createHash('md5').update(s).digest('hex')
type Order = (a: PublicBuild, b: PublicBuild) => number
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const recent: Order = (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || compare(a.id, b.id)
/** Bayesian average: a single 5-star vote should not outrank many good ones. */
const score = (b: PublicBuild) => ((b.ratingAverage ?? 0) * b.ratingCount + 3 * 5) / (b.ratingCount + 5)
/** Every game gets one build before any gets its second. The seed keeps pages stable. */
function mixed(list: PublicBuild[], seed: string) {
  const s = seed.replace(/[^a-z0-9]/gi, '').slice(0, 8), turn = new Map<PublicBuild, number>(), seen = new Map<string, number>(), games = new Map<string, string>()
  for (const [b] of list.map((b) => [b, md5(b.id + s)] as const).sort((x, y) => compare(x[1], y[1]))) { const n = (seen.get(b.game) ?? 0) + 1; seen.set(b.game, n); turn.set(b, n) }
  for (const game of seen.keys()) games.set(game, md5(game + s))
  return list.sort((a, b) => turn.get(a)! - turn.get(b)! || compare(games.get(a.game)!, games.get(b.game)!))
}
const paged = (rows: BuildCard[], total: number, page: number) => ({ rows, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)) })

/** Published builds come from the catalogue and the database together. A person's own lists are all in the database. */
export async function listBuilds(db: Db, userId: string | null, f: BuildFilter) {
  if (f.mine || f.favoritesOf || f.collection) return listStored(db, userId, f)
  const term = f.q?.slice(0, 80).toLowerCase(), ids = f.ids && new Set(f.ids), page = Math.max(1, f.page ?? 1)
  const found = (await publicBuilds(db, f.game, f.catalogueOnly)).filter((b) => (!f.category || b.category === f.category) && (!f.origin || b.origin === f.origin) && (!f.freshness || b.freshness === f.freshness)
    && (!f.author || b.authorHandle === f.author) && (!term || b.title.toLowerCase().includes(term) || b.summary.toLowerCase().includes(term)) && (!ids || ids.has(b.id)))
  const sorted = f.sort === 'mixed' ? mixed(found, f.seed ?? '') : found.sort(f.sort === 'rating' ? (a, b) => score(b) - score(a) || recent(a, b) : recent)
  return paged(sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE), found.length, page)
}
async function listStored(db: Db, userId: string | null, f: BuildFilter) {
  const params: unknown[] = [], where: string[] = [f.mine ? 'b.author_id = app_uid()' : `b.visibility = 'published'`]
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replaceAll('?', `$${params.length}`)) }
  if (f.favoritesOf) add('exists (select 1 from favorites x where x.build_id = b.id and x.user_id = ?::text::uuid)', f.favoritesOf)
  if (f.collection) add('exists (select 1 from collection_builds x where x.build_id = b.id and x.collection_id = ?::text::uuid)', f.collection)
  const page = Math.max(1, f.page ?? 1), clause = where.join(' and ')
  return db.as(userId, async (q) => {
    const found = await q<BuildCard & { slots: BuildConfig['slots'] }>(`select ${CARD}, 0 as favorites, b.config->'slots' as slots ${FROM} where ${clause} order by b.updated_at desc, b.id limit ${PER_PAGE} offset ${(page - 1) * PER_PAGE}`, params)
    const [n] = await q<{ n: number }>(`select count(*)::int as n ${FROM} where ${clause}`, params)
    return paged(found.map(({ slots, ...b }) => ({ ...b, preview: previewOf(b.game, slots) })), n!.n, page)
  })
}
export async function getBuild(db: Db, userId: string | null, game: string, slug: string): Promise<BuildDetail | null> {
  const written = writtenBuild(game, slug)
  if (written) {
    const card = platformBuild(game, slug, (await marks(db, game)).get(`${game}/${slug}`))
    return card && { ...card, authorId: null, guide: written.guide, freshnessNote: '', adapterVersion: getAdapter(game)!.adapterVersion, revision: 1, createdAt: card.updatedAt, verifiedAt: null, method: written.method as BuildDetail['method'], forkedFrom: null }
  }
  const [b] = await optional(() => db.as(userId, (q) => q<BuildDetail>(
    `select ${CARD}, 0 as favorites, b.author_id as "authorId", b.guide, b.config, b.freshness_note as "freshnessNote", b.adapter_version as "adapterVersion", b.revision, b.created_at as "createdAt", b.verified_at as "verifiedAt", b.method,
      (select jsonb_build_object('slug', f.slug, 'title', f.title) from builds f where f.id = b.forked_from) as "forkedFrom" ${FROM} where b.game_slug = $1 and b.slug = $2 and b.author_id is not null`, [game, slug])), [])
  return b ?? null
}
export const listRevisions = (db: Db, userId: string | null, buildId: string) => optional(() => db.as(userId, (q) => q<{ revision: number; note: string; at: Date; snapshot: { title: string; config: BuildConfig } }>(
  'select revision, note, created_at as at, snapshot from build_revisions where build_id = $1 order by revision desc limit 50', [buildId])), [])

const slugify = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'build'
const suffix = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')

export async function saveBuild(db: Db, user: SessionUser, raw: BuildInput): Promise<{ id: string; slug: string }> {
  const parsed = buildInput.safeParse(raw)
  if (!parsed.success) throw new UserError(parsed.error.issues[0]!.message)
  const v = parsed.data, adapter = getAdapter(v.game)
  if (!adapter) throw new UserError('Builds are not supported for this game yet.')
  if (!adapter.categories.some((c) => c.id === v.category)) throw new UserError('Choose a category.')
  const config = sanitizeConfig(adapter, v.config), ids = Object.values(config.slots).filter((s): s is string => !!s)
  await ensureGame(db, v.game)
  const saved = await db.as(user.id, async (q) => {
    const [version] = await q<{ id: number }>('select current_version_id::int as id from games where slug = $1', [v.game])
    if (!version?.id) throw new UserError('This game has no data yet.')
    const data = calcData(v.game, ids), { issues, result } = evaluate(adapter, config, data.items, data.aux)
    const missing = ids.filter((id) => !data.items.some((i) => i.id === id))
    if (missing.length) throw new UserError(`These items do not exist: ${missing.join(', ')}.`)
    if (v.visibility === 'published') {
      if (!ids.length) throw new UserError('Add at least one item before publishing.')
      const error = issues.find((i) => i.level === 'error')
      if (error) throw new UserError(`Fix this before publishing: ${error.message}`)
    }
    const values = [v.visibility, v.title, v.summary, v.guide, v.category, v.difficulty, JSON.stringify(config), JSON.stringify(result.metrics), version.id, adapter.adapterVersion]
    let row: { id: string; slug: string; revision: number } | undefined
    if (v.id) {
      [row] = await q(`update builds set visibility = $1::text::build_visibility, title = $2, summary = $3, guide = $4, category = $5, difficulty = $6::int, config = $7::text::jsonb, metrics = $8::text::jsonb, version_id = $9::int, adapter_version = $10, revision = revision + 1, updated_at = now()
        where id = $11 and author_id = app_uid() and game_slug = $12 returning id, slug, revision`, [...values, v.id, v.game])
      if (!row) throw new UserError('You can only edit your own builds.')
    } else {
      [row] = await q(`insert into builds (visibility, title, summary, guide, category, difficulty, config, metrics, version_id, adapter_version, game_slug, slug, author_id)
        values ($1::text::build_visibility, $2, $3, $4, $5, $6::int, $7::text::jsonb, $8::text::jsonb, $9::int, $10, $11, $12, app_uid()) returning id, slug, revision`, [...values, v.game, `${slugify(v.title)}-${suffix()}`])
    }
    await q('insert into build_revisions (build_id, revision, snapshot, note, editor_id) values ($1, $2::int, $3::text::jsonb, $4, app_uid())', [row!.id, row!.revision, JSON.stringify({ title: v.title, summary: v.summary, guide: v.guide, category: v.category, difficulty: v.difficulty, config }), v.note])
    return row!
  })
  // The author has just rebuilt it on current data; staff verification no longer applies to the new content.
  if (v.id) await db.system(`update builds set freshness = 'current', freshness_note = '', verified_at = null, origin = case when origin = 'verified' then 'community' else origin end where id = $1`, [saved.id])
  else if (v.visibility === 'published') await db.system(
    `insert into notifications (user_id, actor_id, kind, message, href) select follower_id, $1::text::uuid, 'build', $2, $3 from follows where creator_id = $1::text::uuid`, [user.id, `${user.displayName} published "${v.title}".`, `/games/${v.game}/builds/${saved.slug}`])
  return { id: saved.id, slug: saved.slug }
}
export async function restoreRevision(db: Db, user: SessionUser, buildId: string, revision: number) {
  const [r] = await db.as(user.id, (q) => q<{ snapshot: Omit<BuildInput, 'id' | 'game' | 'visibility'>; game: string; visibility: 'draft' | 'published' }>(
    'select r.snapshot, b.game_slug as game, b.visibility from build_revisions r join builds b on b.id = r.build_id where r.build_id = $1 and r.revision = $2::int and b.author_id = app_uid()', [buildId, revision]))
  if (!r) throw new UserError('That version was not found.')
  return saveBuild(db, user, { ...r.snapshot, id: buildId, game: r.game, visibility: r.visibility, note: `Restored version ${revision}` })
}
export async function forkBuild(db: Db, user: SessionUser, game: string, slug: string) {
  const b = await getBuild(db, user.id, game, slug)
  if (!b) throw new UserError('That build was not found.')
  const copy = await saveBuild(db, user, { game, title: `${b.title} (copy)`.slice(0, 100), summary: b.summary, guide: b.guide, category: b.category, difficulty: b.difficulty, visibility: 'draft', config: b.config, note: `Copied from ${b.slug}` })
  await db.system('update builds set forked_from = $2 where id = $1', [copy.id, await rowId(db, b.id, true)])
  return copy
}
export async function deleteBuild(db: Db, user: SessionUser, id: string) {
  const rows = await db.as(user.id, (q) => q('delete from builds where id = $1 and author_id = app_uid() returning id', [id]))
  if (!rows.length) throw new UserError('You can only delete your own builds.')
}

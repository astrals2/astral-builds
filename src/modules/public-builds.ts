/**
 * Every published build: platform builds from the catalogue files, community builds from the database.
 * A platform build gets a row only when someone rates, saves or comments on it, or a moderator acts.
 * Cached public pages show the catalogue only: from the database they need just what a moderator hid.
 */
import { createHash } from 'node:crypto'
import type { BuildConfig } from '@/core/types'
import type { Db } from '@/db/client'
import { optional } from '@/db/optional'
import { catalog } from '@/games/catalog'
import { getAdapter } from '@/games/registry'
import listedHidden from '../../data/hidden.json'
import { catalogueIndex, gameData, gameIndex, itemNames, writtenBuild, type Card, type GameIndex, type Preview } from './catalogue'
import type { BuildCard } from './builds'

export interface PublicBuild extends BuildCard { config: BuildConfig; objective: string | null; preview: Preview[] }

/** A platform build's id, the same on every server without asking the database. */
export function platformId(game: string, slug: string) {
  const h = createHash('sha256').update(`${game}/${slug}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}
const gameName = (slug: string) => catalog.find((g) => g.slug === slug)?.name ?? slug

const fromCard = (game: string, g: GameIndex, c: Card): PublicBuild => ({
  id: platformId(game, c.slug), game, gameName: gameName(game), slug: c.slug, title: c.title, summary: c.summary, category: c.category, difficulty: c.difficulty, config: c.config, metrics: c.metrics, objective: c.objective, preview: c.preview,
  origin: 'platform', freshness: 'current', visibility: 'published', authorHandle: null, authorName: null, ratingAverage: null, ratingCount: 0, favorites: 0, versionLabel: g.version, updatedAt: new Date(g.at),
})

/** What the database adds to platform builds: ratings, and the ones a moderator hid. Most have nothing. */
export interface Mark { game: string; slug: string; visibility: string; ratingAverage: number | null; ratingCount: number }
/** What was hidden at the last answer, for when the next one does not come. */
const lastHidden = new Set<string>()
const hiddenMark = (key: string): [string, Mark] => { const [game, slug] = key.split('/') as [string, string]; return [key, { game, slug, visibility: 'hidden', ratingAverage: null, ratingCount: 0 }] }
/**
 * A hidden build must not come back because the database stopped answering: `data/hidden.json`
 * holds those that have to stay hidden on a server that never reached it.
 */
export async function marks(db: Db, game = ''): Promise<Map<string, Mark>> {
  const rows = await optional<Mark[] | null>(() => db.system<Mark>(
    `select b.game_slug as game, b.slug, b.visibility, r.average as "ratingAverage", coalesce(r.count, 0) as "ratingCount"
     from builds b left join (select build_id, avg(score)::float as average, count(*)::int as count from ratings group by build_id) r on r.build_id = b.id
     where b.author_id is null and ($1 = '' or b.game_slug = $1) and (b.visibility <> 'published' or r.count > 0)`, [game]), null)
  if (rows) {
    for (const key of lastHidden) if (!game || key.startsWith(`${game}/`)) lastHidden.delete(key)
    for (const x of rows) if (x.visibility === 'hidden') lastHidden.add(`${x.game}/${x.slug}`)
  }
  const kept = [...(listedHidden as string[]), ...lastHidden].filter((k) => !game || k.startsWith(`${game}/`))
  return new Map([...(rows ?? []).map((x): [string, Mark] => [`${x.game}/${x.slug}`, x]), ...kept.map(hiddenMark)])
}

export function platformBuild(game: string, slug: string, mark?: Mark): PublicBuild | null {
  const g = gameIndex(game), card = g?.builds.find((b) => b.slug === slug)
  return g && card && mark?.visibility !== 'hidden' ? { ...fromCard(game, g, card), ...(mark && { ratingAverage: mark.ratingAverage, ratingCount: mark.ratingCount }) } : null
}

/** ponytail: reads every community build at once. Filter and page in SQL when there are thousands. */
async function community(db: Db, game: string): Promise<PublicBuild[]> {
  const rows = await optional(() => db.as(null, (q) => q<PublicBuild>(
    `select b.id, b.game_slug as game, g.name as "gameName", b.slug, b.title, b.summary, b.category, b.origin, b.freshness, b.difficulty, b.visibility, p.handle as "authorHandle", p.display_name as "authorName",
       r.average as "ratingAverage", coalesce(r.count, 0) as "ratingCount", 0 as favorites, v.label as "versionLabel", b.updated_at as "updatedAt", b.metrics, b.config, b.method->>'objective' as objective
     from builds b join games g on g.slug = b.game_slug join game_versions v on v.id = b.version_id left join profiles p on p.user_id = b.author_id
       left join lateral (select avg(score)::float as average, count(*)::int as count from ratings where build_id = b.id) r on true
     where b.author_id is not null and b.visibility = 'published' and ($1 = '' or b.game_slug = $1)`, [game])), [])
  return rows.map((b) => ({ ...b, updatedAt: new Date(b.updatedAt), preview: previewOf(b.game, b.config.slots) }))
}
export function previewOf(game: string, slots: BuildConfig['slots']): Preview[] {
  const byId = new Map(itemNames(game).map(([id, kind, name]) => [id, { id, kind, name }]))
  return (getAdapter(game)?.slots ?? []).flatMap((s) => byId.get(slots?.[s.id] ?? '') ?? []).slice(0, 3)
}

/** `catalogueOnly` is for cached public pages: no community builds and no ratings. */
export async function publicBuilds(db: Db, game = '', catalogueOnly = false): Promise<PublicBuild[]> {
  const [mark, others] = await Promise.all([marks(db, game), catalogueOnly ? [] : community(db, game)])
  const games = game ? [game] : Object.keys(catalogueIndex().games)
  const platform = games.flatMap((slug) => {
    const g = gameIndex(slug)
    return (g?.builds ?? []).flatMap((c) => {
      const m = mark.get(`${slug}/${c.slug}`)
      if (m?.visibility === 'hidden') return []
      return [{ ...fromCard(slug, g!, c), ...(m && !catalogueOnly && { ratingAverage: m.ratingAverage, ratingCount: m.ratingCount }) }]
    })
  })
  return [...platform, ...others]
}

let ids: { index: object; map: Map<string, { game: string; slug: string }> } | undefined
function platformById(id: string) {
  const index = catalogueIndex()
  if (ids?.index !== index) ids = { index, map: new Map(Object.entries(index.games).flatMap(([game, g]) => g.builds.map((b) => [platformId(game, b.slug), { game, slug: b.slug }] as const))) }
  return ids.map.get(id)
}

/** A community build needs its game and a version in the database. A game added since the last seed gets them here. */
export async function ensureGame(db: Db, game: string) {
  const g = gameIndex(game), entry = catalog.find((x) => x.slug === game), adapter = getAdapter(game)
  if (!g || !entry || !adapter) return
  if ((await db.system('select 1 from games where slug = $1 and current_version_id is not null', [game])).length) return
  await db.tx(async (q) => {
    await q(`insert into games (slug, name, section, position, status) values ($1, $2, $3, $4::int, $5::text::game_status) on conflict (slug) do nothing`, [game, entry.name, entry.section, catalog.indexOf(entry) + 1, entry.status])
    await q(`insert into game_versions (game_slug, label, adapter_version, checksum, aux) values ($1, $2, $3, $4, $5::text::jsonb) on conflict (game_slug, checksum, adapter_version) do nothing`, [game, g.version, adapter.adapterVersion, g.checksum, JSON.stringify(gameData(game)!.aux)])
    await q(`update games set current_version_id = (select id from game_versions where game_slug = $1 and checksum = $2 and adapter_version = $3) where slug = $1 and current_version_id is null`, [game, g.checksum, adapter.adapterVersion])
  })
}

/**
 * The row of a build, for what refers to one by id. The id of a platform build is worked out from
 * its address: `create` adds its row on first use. Null when there is none and it was not asked for.
 */
export async function rowId(db: Db, id: string, create = false): Promise<string | null> {
  const at = platformById(id)
  if (!at) return id
  const find = async () => (await db.system<{ id: string }>('select id from builds where game_slug = $1 and slug = $2', [at.game, at.slug]))[0]?.id ?? null
  const found = await find()
  if (found || !create) return found
  await ensureGame(db, at.game)
  const g = gameIndex(at.game)!, c = g.builds.find((b) => b.slug === at.slug)!, written = writtenBuild(at.game, at.slug)!, adapter = getAdapter(at.game)!
  await db.system(
    `insert into builds (game_slug, slug, title, summary, guide, category, difficulty, origin, visibility, config, metrics, method, version_id, adapter_version)
     select $1, $2, $3, $4, $5, $6, $7::int, 'platform', 'published', $8::text::jsonb, $9::text::jsonb, $10::text::jsonb, current_version_id, $11 from games where slug = $1
     on conflict (game_slug, slug) do nothing`,
    [at.game, at.slug, c.title, c.summary, written.guide, c.category, c.difficulty, JSON.stringify(c.config), JSON.stringify(c.metrics), JSON.stringify(written.method), adapter.adapterVersion])
  return find()
}

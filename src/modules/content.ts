import type { Db } from '@/db/client'
import { optional } from '@/db/optional'
import { getAdapter } from '@/games/registry'
import { catalogueIndex, gameIndex } from './catalogue'
import { getGame, type ItemChangeRow } from './items'

export interface GuideRow { game: string; gameName: string; slug: string; title: string; summary: string; stage: 'fundamentals' | 'early' | 'mid' | 'endgame'; body: string; version: string | null; updatedAt: Date; published: boolean }
const STAGES = ['fundamentals', 'early', 'mid', 'endgame']
const written = (game: string): GuideRow[] => catalogueIndex().guides.filter((g) => !game || g.game === game).flatMap((g) => {
  const found = getGame(g.game), at = gameIndex(g.game)?.at
  return found && at ? [{ ...g, stage: g.stage as GuideRow['stage'], gameName: found.name, version: found.version, updatedAt: new Date(at), published: true }] : []
})
/** Guides that people wrote on the site. One at the address of a shipped guide replaces it. */
const shared = (db: Db, game: string) => optional(() => db.as(null, (q) => q<GuideRow>(
  `select x.game_slug as game, g.name as "gameName", x.slug, x.title, x.summary, x.stage, x.body, x.published, v.label as version, x.updated_at as "updatedAt" from guides x join games g on g.slug = x.game_slug left join game_versions v on v.id = x.version_id
   where x.published and x.author_id is not null and ($1 = '' or x.game_slug = $1)`, [game])), [])
/** `db` null: the shipped guides only, for cached public pages. */
export async function listGuides(db: Db | null, game = '') {
  const all = new Map([...written(game), ...(db ? await shared(db, game) : [])].map((g) => [`${g.game}/${g.slug}`, g])), position = (slug: string) => getGame(slug)?.position ?? 0
  return [...all.values()].sort((a, b) => position(a.game) - position(b.game) || STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage) || a.title.localeCompare(b.title, 'en'))
}
export const getGuide = async (db: Db, game: string, slug: string) => (await listGuides(db, game)).find((g) => g.game === game && g.slug === slug) ?? null

export interface VersionRow { id: number; label: string; at: Date; adapter: string; added: number; removed: number; changed: number }
/** The history of imports is only in the database. Without it, the version on the site stands alone. */
export async function listVersions(db: Db, game: string): Promise<VersionRow[]> {
  const rows = await optional(() => db.as(null, (q) => q<VersionRow>(
    `select v.id::int as id, v.label, v.created_at as at, v.adapter_version as adapter, count(*) filter (where c.change = 'added')::int as added, count(*) filter (where c.change = 'removed')::int as removed, count(*) filter (where c.change = 'changed')::int as changed
     from game_versions v left join item_changes c on c.version_id = v.id where v.game_slug = $1 group by v.id order by v.id desc limit 30`, [game])), [])
  const x = gameIndex(game), adapter = getAdapter(game)
  return rows.length || !x || !adapter ? rows : [{ id: x.versionId, label: x.version, at: new Date(x.at), adapter: adapter.adapterVersion, added: 0, removed: 0, changed: 0 }]
}
export const listChanges = (db: Db, game: string, versionId: number) => optional(() => db.as(null, (q) => q<ItemChangeRow>(
  `select c.change, c.item_id as "itemId", c.item_name as "itemName", c.fields, v.label as version, c.created_at as at from item_changes c join game_versions v on v.id = c.version_id where c.game_slug = $1 and c.version_id = $2::int order by c.change, c.item_name limit 300`, [game, versionId])), [])
export const affectedBuilds = (db: Db, game: string) => optional(() => db.as(null, (q) => q<{ slug: string; title: string; freshness: string; note: string }>(
  `select slug, title, freshness, freshness_note as note from builds where game_slug = $1 and author_id is not null and visibility = 'published' and freshness in ('awaiting_review', 'possibly_outdated', 'outdated') order by title limit 50`, [game])), [])

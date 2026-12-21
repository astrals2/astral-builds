import type { GameDataset, GameItem, SourceRef } from '@/core/types'
import type { Query } from '@/db/client'

export const ITEM_COLUMNS = `i.id, i.kind, i.name, i.type, i.rarity, i.description, i.stats, i.effects, i.tags, i.acquisition, i.source_url as "sourceUrl", i.data`
const tidy = (r: GameItem): GameItem => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)) as unknown as GameItem

export interface GameRow { slug: string; name: string; section: string; status: 'available' | 'in_development' | 'awaiting_data' | 'legacy'; note: string; position: number; version: string | null; versionId: number | null; items: number; builds: number }
const GAME = `select g.slug, g.name, g.section, g.status, g.status_note as note, g.position, v.label as version, v.id::int as "versionId",
  (select count(*)::int from items i where i.game_slug = g.slug and not i.removed) as items,
  (select count(*)::int from builds b where b.game_slug = g.slug and b.visibility = 'published') as builds
  from games g left join game_versions v on v.id = g.current_version_id`
export const listGames = (q: Query) => q<GameRow>(`${GAME} order by g.position`)
export const getGame = async (q: Query, slug: string) => (await q<GameRow>(`${GAME} where g.slug = $1`, [slug]))[0] ?? null

export async function getAux(q: Query, slug: string): Promise<Record<string, unknown>> {
  return (await q<{ aux: Record<string, unknown> }>('select v.aux from games g join game_versions v on v.id = g.current_version_id where g.slug = $1', [slug]))[0]?.aux ?? {}
}
export async function itemsByIds(q: Query, slug: string, ids: string[]): Promise<GameItem[]> {
  if (!ids.length) return []
  return (await q<GameItem>(`select ${ITEM_COLUMNS} from items i where i.game_slug = $1 and not i.removed and i.id in (select jsonb_array_elements_text($2::text::jsonb))`, [slug, JSON.stringify(ids)])).map(tidy)
}
export async function itemsByKinds(q: Query, slug: string, kinds: string[]): Promise<GameItem[]> {
  return (await q<GameItem>(`select ${ITEM_COLUMNS} from items i where i.game_slug = $1 and not i.removed and i.kind in (select jsonb_array_elements_text($2::text::jsonb)) order by i.name`, [slug, JSON.stringify(kinds)])).map(tidy)
}

export interface ItemFilter { game: string; kind?: string; type?: string; rarity?: string; q?: string; sort?: string; page?: number }
export const PAGE = 50
export async function browseItems(q: Query, f: ItemFilter) {
  const params: unknown[] = [f.game], where = ['i.game_slug = $1', 'not i.removed']
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replaceAll('?', `$${params.length}`)) }
  if (f.kind) add('i.kind = ?', f.kind)
  if (f.type) add('i.type = ?', f.type)
  if (f.rarity) add('i.rarity = ?', f.rarity)
  if (f.q) add(`(i.name ilike '%' || ? || '%' or i.effects::text ilike '%' || ? || '%' or word_similarity(?, i.name) > 0.5)`, f.q.replace(/[\\%_]/g, '\\$&').slice(0, 80))
  // The stat name goes in as a parameter; it is never spliced into the SQL.
  let order = 'i.name'
  if (f.sort) { params.push(f.sort); order = `(i.stats->>$${params.length})::numeric desc nulls last, i.name` }
  const clause = where.join(' and '), base = f.sort ? params.slice(0, -1) : params, page = Math.max(1, f.page ?? 1)
  const [rows, [n]] = await Promise.all([
    q<GameItem>(`select ${ITEM_COLUMNS} from items i where ${clause} order by ${order} limit ${PAGE} offset ${(page - 1) * PAGE}`, params),
    q<{ n: number }>(`select count(*)::int as n from items i where ${clause}`, base),
  ])
  return { rows: rows.map(tidy), total: n!.n, page, pages: Math.max(1, Math.ceil(n!.n / PAGE)) }
}
export async function facets(q: Query, game: string, kind?: string) {
  const [kinds, types, rarities] = await Promise.all([
    q<{ v: string; n: number }>('select kind as v, count(*)::int as n from items where game_slug = $1 and not removed group by 1 order by 1', [game]),
    q<{ v: string; n: number }>(`select type as v, count(*)::int as n from items where game_slug = $1 and not removed and type is not null and ($2 = '' or kind = $2) group by 1 order by 1 limit 60`, [game, kind ?? '']),
    q<{ v: string; n: number }>(`select rarity as v, count(*)::int as n from items where game_slug = $1 and not removed and rarity is not null and ($2 = '' or kind = $2) group by 1 order by 1`, [game, kind ?? '']),
  ])
  return { kinds, types, rarities: rarities.sort((a, b) => a.v.localeCompare(b.v, 'en', { numeric: true })) }
}
export interface ItemChangeRow { change: string; itemId: string; itemName: string; fields: { field: string; before: unknown; after: unknown }[]; version: string; at: Date }
export async function getItem(q: Query, game: string, id: string) {
  const [row] = await q<GameItem & { removed: boolean; versionLabel: string; updatedAt: Date; source: SourceRef | null }>(
    `select ${ITEM_COLUMNS}, i.removed, v.label as "versionLabel", i.updated_at as "updatedAt",
      case when s.id is null then null else jsonb_build_object('id', s.id, 'name', s.name, 'url', s.url, 'licence', s.licence, 'reliability', s.reliability, 'verifiedAt', s.verified_at, 'type', s.type) end as source
     from items i join game_versions v on v.id = i.version_id left join sources s on s.id = i.source_id where i.game_slug = $1 and i.id = $2`, [game, id])
  if (!row) return null
  const [usedBy, changes, related] = await Promise.all([
    q<{ slug: string; title: string; origin: string }>(`select distinct b.slug, b.title, b.origin from build_items x join builds b on b.id = x.build_id where x.game_slug = $1 and x.item_id = $2 and b.visibility = 'published' order by b.title limit 20`, [game, id]),
    q<ItemChangeRow>(`select c.change, c.item_id as "itemId", c.item_name as "itemName", c.fields, v.label as version, c.created_at as at from item_changes c join game_versions v on v.id = c.version_id where c.game_slug = $1 and c.item_id = $2 order by c.id desc limit 10`, [game, id]),
    row.tags[0] ? q<{ id: string; name: string; kind: string }>(`select id, name, kind from items where game_slug = $1 and $2 = any(tags) and id <> $3 and not removed order by similarity(name, $4) desc limit 12`, [game, row.tags[0], id, row.name]) : Promise.resolve([]),
  ])
  return { item: tidy(row), removed: row.removed, versionLabel: row.versionLabel, updatedAt: row.updatedAt, source: row.source, usedBy, changes, related }
}
export const listSources = (q: Query, game?: string) => q<SourceRef & { game: string; gameName: string }>(
  `select s.id, s.name, s.url, s.type, s.licence, s.reliability, s.published_at::text as "publishedAt", s.verified_at::text as "verifiedAt", s.notes, s.game_slug as game, g.name as "gameName" from sources s join games g on g.slug = s.game_slug where $1 = '' or s.game_slug = $1 order by g.position`, [game ?? ''])

/** A dataset view for the calculation engine, limited to what a build uses. */
export async function calcData(q: Query, slug: string, ids: string[]): Promise<Pick<GameDataset, 'items' | 'aux'>> {
  const [items, aux] = await Promise.all([itemsByIds(q, slug, ids), getAux(q, slug)])
  return { items, aux }
}

import { matcher } from '@/core/trigram'
import type { GameDataset, GameItem, SourceRef } from '@/core/types'
import type { Query } from '@/db/client'
import { readItems } from './item-store'
import { LISTED } from './listed'

export interface GameRow { slug: string; name: string; section: string; status: 'available' | 'in_development' | 'awaiting_data' | 'legacy'; note: string; position: number; version: string | null; versionId: number | null; items: number; builds: number }
const GAME = `select g.slug, g.name, g.section, g.status, g.status_note as note, g.position, v.label as version, v.id::int as "versionId",
  coalesce((select i.live from game_items i where i.game_slug = g.slug), 0) as items,
  (select count(*)::int from builds b where b.game_slug = g.slug and b.visibility = 'published') as builds
  from games g left join game_versions v on v.id = g.current_version_id`
export const listGames = (q: Query) => q<GameRow>(`${GAME} order by g.position`)
export const getGame = async (q: Query, slug: string) => (await q<GameRow>(`${GAME} where g.slug = $1`, [slug]))[0] ?? null

export async function getAux(q: Query, slug: string): Promise<Record<string, unknown>> {
  return (await q<{ aux: Record<string, unknown> }>('select v.aux from games g join game_versions v on v.id = g.current_version_id where g.slug = $1', [slug]))[0]?.aux ?? {}
}
export async function itemsByIds(q: Query, slug: string, ids: string[]): Promise<GameItem[]> {
  if (!ids.length) return []
  const { all } = await readItems(q, slug)
  return [...new Set(ids)].flatMap((id) => { const x = all.get(id); return x && !x.removed ? [x.item] : [] })
}
export async function itemsByKinds(q: Query, slug: string, kinds: string[]): Promise<GameItem[]> {
  return (await readItems(q, slug)).live.filter((i) => kinds.includes(i.kind))
}

export interface ItemFilter { game: string; kind?: string; type?: string; rarity?: string; q?: string; sort?: string; page?: number }
export const PAGE = 50
export async function browseItems(q: Query, f: ItemFilter) {
  const term = f.q?.slice(0, 80).toLowerCase() ?? '', close = matcher(term), { sort } = f
  let rows = (await readItems(q, f.game)).live.filter((i) => (!f.kind || i.kind === f.kind) && (!f.type || i.type === f.type) && (!f.rarity || i.rarity === f.rarity)
    && (!term || i.name.toLowerCase().includes(term) || i.effects.some((e) => e.toLowerCase().includes(term)) || close.wordSimilarity(i.name, 0.5) > 0.5))
  // They come sorted by name, and sorting keeps that order between equals. Items without the number go last.
  if (sort) { const n = (i: GameItem) => (Object.hasOwn(i.stats, sort) ? i.stats[sort] ?? -Infinity : -Infinity); rows = rows.sort((a, b) => (n(a) === n(b) ? 0 : n(b) - n(a))) }
  const page = Math.max(1, f.page ?? 1)
  return { rows: rows.slice((page - 1) * PAGE, page * PAGE), total: rows.length, page, pages: Math.max(1, Math.ceil(rows.length / PAGE)) }
}
export async function facets(q: Query, game: string, kind?: string) {
  const { live } = await readItems(q, game), some = kind ? live.filter((i) => i.kind === kind) : live
  const count = (list: GameItem[], of: 'kind' | 'type' | 'rarity') => {
    const n = new Map<string, number>()
    for (const i of list) { const v = i[of]; if (v != null) n.set(v, (n.get(v) ?? 0) + 1) }
    return [...n].map(([v, n]) => ({ v, n })).sort((a, b) => a.v.localeCompare(b.v, 'en', { numeric: true }))
  }
  return { kinds: count(live, 'kind'), types: count(some, 'type').slice(0, 60), rarities: count(some, 'rarity') }
}
export interface ItemChangeRow { change: string; itemId: string; itemName: string; fields: { field: string; before: unknown; after: unknown }[]; version: string; at: Date }
export async function getItem(q: Query, game: string, id: string) {
  const { all, live } = await readItems(q, game), row = all.get(id)
  if (!row) return null
  const { item } = row, tag = item.tags[0], near = matcher(item.name)
  const [[from], usedBy, changes] = await Promise.all([
    q<{ label: string; source: SourceRef | null }>(
      `select v.label, case when s.id is null then null else jsonb_build_object('id', s.id, 'name', s.name, 'url', s.url, 'licence', s.licence, 'reliability', s.reliability, 'verifiedAt', s.verified_at, 'type', s.type) end as source
       from game_versions v left join sources s on s.id = $2 where v.id = $1::int`, [row.version, row.source]),
    q<{ slug: string; title: string; origin: string; freshness: string }>(`select b.slug, b.title, b.origin, b.freshness from builds b where b.game_slug = $1 and b.visibility = 'published' and exists (select 1 from jsonb_each_text(b.config->'slots') s where s.value = $2) order by (${LISTED}) desc, b.title limit 20`, [game, id]),
    q<ItemChangeRow>(`select c.change, c.item_id as "itemId", c.item_name as "itemName", c.fields, v.label as version, c.created_at as at from item_changes c join game_versions v on v.id = c.version_id where c.game_slug = $1 and c.item_id = $2 order by c.id desc limit 10`, [game, id]),
  ])
  const related = tag ? live.filter((i) => i.id !== id && i.tags.includes(tag)).map((i) => ({ id: i.id, name: i.name, kind: i.kind, near: near.similarity(i.name) })).sort((a, b) => b.near - a.near).slice(0, 12) : []
  return { item, removed: !!row.removed, versionLabel: from!.label, updatedAt: new Date(row.at), source: from!.source, usedBy, changes, related }
}
export const listSources = (q: Query, game?: string) => q<SourceRef & { game: string; gameName: string }>(
  `select s.id, s.name, s.url, s.type, s.licence, s.reliability, s.published_at::text as "publishedAt", s.verified_at::text as "verifiedAt", s.notes, s.game_slug as game, g.name as "gameName" from sources s join games g on g.slug = s.game_slug where $1 = '' or s.game_slug = $1 order by g.position`, [game ?? ''])

/** A dataset view for the calculation engine, limited to what a build uses. */
export async function calcData(q: Query, slug: string, ids: string[]): Promise<Pick<GameDataset, 'items' | 'aux'>> {
  const [items, aux] = await Promise.all([itemsByIds(q, slug, ids), getAux(q, slug)])
  return { items, aux }
}

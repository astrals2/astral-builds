import { matcher } from '@/core/trigram'
import type { GameDataset, GameItem, GameStatus, SourceRef } from '@/core/types'
import type { Db } from '@/db/client'
import { optional } from '@/db/optional'
import { catalog } from '@/games/catalog'
import { gameData, gameIndex } from './catalogue'
import { listed } from './listed'
import { publicBuilds } from './public-builds'

export interface GameRow { slug: string; name: string; section: string; status: GameStatus; note: string; position: number; version: string | null; versionId: number | null; items: number; builds: number }
const row = (g: (typeof catalog)[number], position: number): GameRow => {
  const x = gameIndex(g.slug)
  return { slug: g.slug, name: g.name, section: g.section, status: g.status, note: g.note, position, version: x?.version ?? null, versionId: x?.versionId ?? null, items: x?.live ?? 0, builds: x?.builds.length ?? 0 }
}
export const listGames = (): GameRow[] => catalog.map((g, i) => row(g, i + 1))
export const getGame = (slug: string): GameRow | null => { const i = catalog.findIndex((g) => g.slug === slug); return i < 0 ? null : row(catalog[i]!, i + 1) }

export const getAux = (slug: string): Record<string, unknown> => gameData(slug)?.aux ?? {}
export function itemsByIds(slug: string, ids: string[]): GameItem[] {
  const data = ids.length ? gameData(slug) : null
  return data ? [...new Set(ids)].flatMap((id) => data.byId.get(id) ?? []) : []
}
export const itemsByKinds = (slug: string, kinds: string[]): GameItem[] => gameData(slug)?.live.filter((i) => kinds.includes(i.kind)) ?? []

export interface ItemFilter { game: string; kind?: string; type?: string; rarity?: string; q?: string; sort?: string; page?: number }
export const PAGE = 50
export function browseItems(f: ItemFilter) {
  const term = f.q?.slice(0, 80).toLowerCase() ?? '', close = matcher(term), { sort } = f
  let rows = (gameData(f.game)?.live ?? []).filter((i) => (!f.kind || i.kind === f.kind) && (!f.type || i.type === f.type) && (!f.rarity || i.rarity === f.rarity)
    && (!term || i.name.toLowerCase().includes(term) || i.effects.some((e) => e.toLowerCase().includes(term)) || close.wordSimilarity(i.name, 0.5) > 0.5))
  // They come sorted by name, and sorting keeps that order between equals. Items without the number go last.
  if (sort) { const n = (i: GameItem) => (Object.hasOwn(i.stats, sort) ? i.stats[sort] ?? -Infinity : -Infinity); rows = rows.sort((a, b) => (n(a) === n(b) ? 0 : n(b) - n(a))) }
  const page = Math.max(1, f.page ?? 1)
  return { rows: rows.slice((page - 1) * PAGE, page * PAGE), total: rows.length, page, pages: Math.max(1, Math.ceil(rows.length / PAGE)) }
}
export function facets(game: string, kind?: string) {
  const live = gameData(game)?.live ?? [], some = kind ? live.filter((i) => i.kind === kind) : live
  const count = (list: GameItem[], of: 'kind' | 'type' | 'rarity') => {
    const n = new Map<string, number>()
    for (const i of list) { const v = i[of]; if (v != null) n.set(v, (n.get(v) ?? 0) + 1) }
    return [...n].map(([v, n]) => ({ v, n })).sort((a, b) => a.v.localeCompare(b.v, 'en', { numeric: true }))
  }
  return { kinds: count(live, 'kind'), types: count(some, 'type').slice(0, 60), rarities: count(some, 'rarity') }
}
export interface ItemChangeRow { change: string; itemId: string; itemName: string; fields: { field: string; before: unknown; after: unknown }[]; version: string; at: Date }
export async function getItem(db: Db, game: string, id: string, { catalogueOnly = false } = {}) {
  const data = gameData(game), item = data?.byId.get(id)
  if (!data || !item) return null
  const x = gameIndex(game)!, tag = item.tags[0], near = matcher(item.name)
  const [builds, changes] = await Promise.all([
    publicBuilds(db, game, catalogueOnly),
    catalogueOnly ? ([] as ItemChangeRow[]) : optional(() => db.as(null, (q) => q<ItemChangeRow>(`select c.change, c.item_id as "itemId", c.item_name as "itemName", c.fields, v.label as version, c.created_at as at from item_changes c join game_versions v on v.id = c.version_id where c.game_slug = $1 and c.item_id = $2 order by c.id desc limit 10`, [game, id])), []),
  ])
  const usedBy = builds.filter((b) => Object.values(b.config.slots).includes(id)).sort((a, b) => Number(listed(b)) - Number(listed(a)) || a.title.localeCompare(b.title, 'en')).slice(0, 20)
    .map(({ slug, title, origin, freshness }) => ({ slug, title, origin, freshness }))
  const related = tag ? data.live.filter((i) => i.id !== id && i.tags.includes(tag)).map((i) => ({ id: i.id, name: i.name, kind: i.kind, near: near.similarity(i.name) })).sort((a, b) => b.near - a.near).slice(0, 12) : []
  return { item, removed: false, versionLabel: x.version, updatedAt: new Date(x.at), source: x.sources[0] ?? null, usedBy, changes, related }
}
export const listSources = (game?: string) => catalog.filter((g) => !game || g.slug === game)
  .flatMap((g) => (gameIndex(g.slug)?.sources ?? []).map((s): SourceRef & { game: string; gameName: string } => ({ ...s, game: g.slug, gameName: g.name })))

/** A dataset view for the calculation engine, limited to what a build uses. */
export const calcData = (slug: string, ids: string[]): Pick<GameDataset, 'items' | 'aux'> => ({ items: itemsByIds(slug, ids), aux: getAux(slug) })

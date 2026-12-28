import { worthIndexing } from '@/core/browse'
import type { Db } from '@/db/client'
import { optional } from '@/db/optional'
import { getAdapter } from '@/games/registry'
import { seriesList } from '@/games/series'
import { tierSpecs } from '@/games/tier-specs'
import { HTML_LANG, LOCALES, localePath } from '@/lib/i18n'
import { facetCounts, hubs, seriesMembers, spansGames } from './browse'
import { gameData, gameIndex } from './catalogue'
import { listGuides } from './content'
import { listGames } from './items'
import { listed } from './listed'
import { publicBuilds } from './public-builds'

/** `english`: the page is not translated, so only its English address is listed. `at`: the last real change, or nothing. */
export interface Entry { path: string; at?: Date; english?: true }
/** A file may hold 50,000 addresses and 50 MB; it must also fit in one function response. */
export const PER_FILE = 10_000
/** `_` never appears in a game's address, so `destiny-2` and the second file of `destiny` cannot be confused. */
const parts = (kind: string, game: string, n: number) => Array.from({ length: Math.ceil(n / PER_FILE) }, (_, i) => `${kind}-${game}${i ? `_${i + 1}` : ''}`)
const games = () => listGames().filter((g) => g.status === 'available' && g.versionId).map((g) => ({ slug: g.slug, at: new Date(gameIndex(g.slug)!.at) }))
/** Listed builds of each game, or of one. */
async function open(db: Db, game = '', catalogueOnly = false) {
  const out = new Map<string, { slug: string; updatedAt: Date; slots: Record<string, string | null> }[]>()
  for (const b of await publicBuilds(db, game, catalogueOnly)) if (listed(b)) { const list = out.get(b.game) ?? []; list.push({ slug: b.slug, updatedAt: b.updatedAt, slots: b.config.slots }); out.set(b.game, list) }
  return out
}
/** Addresses of community builds, without reading the builds themselves. None while the database does not answer. */
const shared = (db: Db, game: string) => optional(() => db.as(null, (q) => q<{ game: string; slug: string; updatedAt: Date; freshness: string; visibility: string }>(
  `select game_slug as game, slug, updated_at as "updatedAt", freshness, visibility from builds where author_id is not null and visibility = 'published' and ($1 = '' or game_slug = $1)`, [game])), [])
/** The builds with a page of their own to list. A cached list shows only the catalogue, but these pages still exist. */
async function addresses(db: Db, game: string, catalogueOnly: boolean) {
  const out = await open(db, game, catalogueOnly)
  if (catalogueOnly) for (const b of await shared(db, game)) if (listed(b)) { const list = out.get(b.game) ?? []; list.push({ slug: b.slug, updatedAt: new Date(b.updatedAt), slots: {} }); out.set(b.game, list) }
  return out
}
const latest = (...d: (Date | undefined)[]) => d.reduce((a, b) => (b && (!a || b > a) ? b : a), undefined)

/** Reads counts, never the items themselves. */
export async function sitemapNames(db: Db, { catalogueOnly = false } = {}): Promise<string[]> {
  const builds = await addresses(db, '', catalogueOnly)
  return ['pages', 'games', 'browse', 'guides', ...games().flatMap((g) => [...parts('builds', g.slug, builds.get(g.slug)?.length ?? 0), ...parts('items', g.slug, gameIndex(g.slug)!.live)])]
}
/** Exactly the pages that allow indexing. Null when there is no such file. */
export async function sitemapEntries(db: Db, name: string, { catalogueOnly = false } = {}): Promise<Entry[] | null> {
  if (name === 'pages') return ['/', '/games', '/builds', '/guides', '/methodology', '/sources', '/privacy', '/terms', '/contact', ...seriesList.map((s) => `/series/${s.slug}`)].map((path) => ({ path }))
  if (name === 'games') {
    const builds = await open(db, '', catalogueOnly)
    return games().flatMap((g): Entry[] => {
      const at = latest(...(builds.get(g.slug) ?? []).map((b) => b.updatedAt)), page = (path: string, at?: Date): Entry => ({ path: `/games/${g.slug}${path}`, ...(at && { at }) })
      return [page('', latest(g.at, at)), ...(at ? [page('/builds', at)] : []), page('/items', g.at), ...['/builder', '/optimizer', ...(tierSpecs[g.slug] ? ['/tier-list'] : [])].map((x) => page(x))]
    })
  }
  if (name === 'browse') {
    const out: Entry[] = []
    for (const g of games()) {
      const a = getAdapter(g.slug)
      if (!a) continue
      const c = await facetCounts(db, a, catalogueOnly)
      for (const h of hubs(a, c)) out.push({ path: `/games/${g.slug}/builds/${h.facet.id}/${h.value.slug}`, at: c.changed(h.facet.id, h.value.value)! })
    }
    for (const s of seriesList) for (const m of (await seriesMembers(db, s, undefined, catalogueOnly)).filter(spansGames)) out.push({ path: `/series/${s.slug}/${m.id}`, at: latest(...m.games.map((g) => g.at))! })
    return out
  }
  if (name === 'guides') {
    const open = new Set(games().map((g) => g.slug))
    return (await listGuides(db)).filter((x) => open.has(x.game)).map((x): Entry => ({ path: `/games/${x.game}/guides/${x.slug}`, at: new Date(x.updatedAt), english: true })).sort((a, b) => (a.path < b.path ? -1 : 1))
  }

  const [, kind, game, part] = /^(builds|items)-([a-z0-9-]+?)(?:_([1-9]\d{0,3}))?$/.exec(name) ?? [], from = (Number(part ?? 1) - 1) * PER_FILE
  if (!kind || !game || part === '1' || !games().some((g) => g.slug === game)) return null
  const builds = (await open(db, game, catalogueOnly)).get(game) ?? []
  if (kind === 'builds') {
    const rows = [...(await addresses(db, game, catalogueOnly)).get(game) ?? []].sort((a, b) => (a.slug < b.slug ? -1 : 1)).slice(from, from + PER_FILE)
    return rows.length ? rows.map((b) => ({ path: `/games/${game}/builds/${b.slug}`, at: b.updatedAt, english: true })) : null
  }
  const slice = [...gameData(game)!.live].sort((a, b) => (a.id < b.id ? -1 : 1)).slice(from, from + PER_FILE)
  if (!slice.length) return null
  const used = new Set(builds.flatMap((b) => Object.values(b.slots)))
  // An import stamps every item it reads, so the date comes from the recorded differences instead.
  const changed = new Map((catalogueOnly ? [] : await optional(() => db.as(null, (q) => q<{ id: string; at: Date }>('select item_id as id, max(created_at) as at from item_changes where game_slug = $1 group by 1', [game])), [])).map((r) => [r.id, new Date(r.at)]))
  return slice.filter((i) => worthIndexing(i, used.has(i.id) ? 1 : 0)).map((i) => ({ path: `/games/${game}/items/${i.id}`, english: true, ...(changed.has(i.id) && { at: changed.get(i.id)! }) }))
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const XML = '<?xml version="1.0" encoding="UTF-8"?>\n'
export function toUrlset(list: Entry[], site: string) {
  const url = (path: string, l: (typeof LOCALES)[number]) => esc(site + localePath(l, path)), alt = (lang: string, href: string) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${href}"/>`
  return `${XML}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${list.flatMap(({ path, at, english }) => (english ? ['en' as const] : LOCALES).map((l) =>
    `<url><loc>${url(path, l)}</loc>${at ? `<lastmod>${at.toISOString()}</lastmod>` : ''}${english ? '' : LOCALES.map((x) => alt(HTML_LANG[x], url(path, x))).join('') + alt('x-default', url(path, 'en'))}</url>`)).join('')}</urlset>`
}
export const toIndex = (names: string[], site: string) => `${XML}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${names.map((n) => `<sitemap><loc>${esc(site)}/sitemaps/${n}.xml</loc></sitemap>`).join('')}</sitemapindex>`

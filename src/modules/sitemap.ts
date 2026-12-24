import { worthIndexing } from '@/core/browse'
import type { Query } from '@/db/client'
import { getAdapter } from '@/games/registry'
import { seriesList } from '@/games/series'
import { tierSpecs } from '@/games/tier-specs'
import { HTML_LANG, LOCALES, localePath } from '@/lib/i18n'
import { facetCounts, hubs, seriesMembers, spansGames } from './browse'
import { LISTED } from './builds'
import { readItems } from './item-store'

/** `english`: the page is not translated, so only its English address is listed. `at`: the last real change, or nothing. */
export interface Entry { path: string; at?: Date; english?: true }
/** A file may hold 50,000 addresses and 50 MB; it must also fit in one function response. */
export const PER_FILE = 10_000
/** `_` never appears in a game's address, so `destiny-2` and the second file of `destiny` cannot be confused. */
const parts = (kind: string, game: string, n: number) => Array.from({ length: Math.ceil(n / PER_FILE) }, (_, i) => `${kind}-${game}${i ? `_${i + 1}` : ''}`)
const games = (q: Query) => q<{ slug: string; at: Date }>(`select g.slug, g.updated_at as at from games g where g.status = 'available' and g.current_version_id is not null order by g.position`)
const latest = (...d: (Date | undefined)[]) => d.reduce((a, b) => (b && (!a || b > a) ? b : a), undefined)

/** Reads counts, never the catalogue itself. */
export async function sitemapNames(q: Query): Promise<string[]> {
  const rows = await q<{ slug: string; items: number; builds: number }>(
    `select g.slug, coalesce(i.live, 0) as items, coalesce(b.n, 0)::int as builds from games g left join game_items i on i.game_slug = g.slug
     left join (select b.game_slug, count(*) as n from builds b where ${LISTED} group by 1) b on b.game_slug = g.slug where g.status = 'available' and g.current_version_id is not null order by g.position`)
  return ['pages', 'games', 'browse', 'guides', ...rows.flatMap((g) => [...parts('builds', g.slug, g.builds), ...parts('items', g.slug, g.items)])]
}
/** Exactly the pages that allow indexing. Null when there is no such file. */
export async function sitemapEntries(q: Query, name: string): Promise<Entry[] | null> {
  if (name === 'pages') return ['/', '/games', '/builds', '/guides', '/methodology', '/sources', '/privacy', '/terms', '/contact', ...seriesList.map((s) => `/series/${s.slug}`)].map((path) => ({ path }))
  if (name === 'games') {
    const counts = new Map((await q<{ slug: string; n: number; at: Date }>(`select b.game_slug as slug, count(*)::int as n, max(b.updated_at) as at from builds b where ${LISTED} group by 1`)).map((c) => [c.slug, c]))
    return (await games(q)).flatMap((g): Entry[] => {
      const c = counts.get(g.slug), page = (path: string, at?: Date): Entry => ({ path: `/games/${g.slug}${path}`, ...(at && { at: new Date(at) }) })
      return [page('', latest(new Date(g.at), c && new Date(c.at))), ...(c ? [page('/builds', c.at)] : []), page('/items', g.at), ...['/builder', '/optimizer', ...(tierSpecs[g.slug] ? ['/tier-list'] : [])].map((x) => page(x))]
    })
  }
  if (name === 'browse') {
    const out: Entry[] = []
    for (const g of await games(q)) {
      const a = getAdapter(g.slug)
      if (!a) continue
      const c = await facetCounts(q, a)
      for (const h of hubs(a, c)) out.push({ path: `/games/${g.slug}/builds/${h.facet.id}/${h.value.slug}`, at: c.changed(h.facet.id, h.value.value)! })
    }
    for (const s of seriesList) for (const m of (await seriesMembers(q, s)).filter(spansGames)) out.push({ path: `/series/${s.slug}/${m.id}`, at: latest(...m.games.map((g) => g.at))! })
    return out
  }
  if (name === 'guides') return (await q<{ path: string; at: Date }>(`select '/games/' || x.game_slug || '/guides/' || x.slug as path, x.updated_at as at from guides x join games g on g.slug = x.game_slug where g.status = 'available' and x.published order by 1`)).map((e) => ({ ...e, at: new Date(e.at), english: true }))

  const [, kind, game, part] = /^(builds|items)-([a-z0-9-]+?)(?:_([1-9]\d{0,3}))?$/.exec(name) ?? [], from = (Number(part ?? 1) - 1) * PER_FILE
  if (!kind || !game || part === '1' || !(await games(q)).some((g) => g.slug === game)) return null
  if (kind === 'builds') {
    const rows = await q<{ slug: string; at: Date }>(`select b.slug, b.updated_at as at from builds b where b.game_slug = $1 and ${LISTED} order by b.slug limit ${PER_FILE} offset $2::int`, [game, from])
    return rows.length ? rows.map((b) => ({ path: `/games/${game}/builds/${b.slug}`, at: new Date(b.at), english: true })) : null
  }
  const { live } = await readItems(q, game), slice = [...live].sort((a, b) => (a.id < b.id ? -1 : 1)).slice(from, from + PER_FILE)
  if (!slice.length) return null
  const used = new Set((await q<{ id: string }>(`select distinct s.value as id from builds b cross join lateral jsonb_each_text(b.config->'slots') s where b.game_slug = $1 and ${LISTED} and s.value is not null`, [game])).map((r) => r.id))
  // An import stamps every item it reads, so the date comes from the recorded differences instead.
  const changed = new Map((await q<{ id: string; at: Date }>('select item_id as id, max(created_at) as at from item_changes where game_slug = $1 group by 1', [game])).map((r) => [r.id, new Date(r.at)]))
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

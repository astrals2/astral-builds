import 'server-only'
import { HTML_LANG, LOCALES, localePath } from '@/lib/i18n'
import { SITE_URL } from '@/lib/url'
import { tierSpecs } from '@/games/tier-specs'
import { readItems } from '@/modules/item-store'
import { pub } from './db'
import { pages, PER_FILE } from './sitemap-pages'

const xml = (body: string) => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } })
const LISTED = `from builds b join games g on g.slug = b.game_slug where g.status = 'available' and b.visibility = 'published' and b.freshness in ('current', 'awaiting_review')`
const games = () => pub((q) => q<{ slug: string }>(`select slug from games where status = 'available' order by position`))
interface Entry { path: string; at?: Date; locales?: readonly (typeof LOCALES)[number][] }
const urls = (list: Entry[]) => xml(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${list.flatMap(({ path, at, locales = LOCALES }) => locales.map((l) => `<url><loc>${SITE_URL}${localePath(l, path)}</loc>${at ? `<lastmod>${new Date(at).toISOString()}</lastmod>` : ''}${locales.length > 1 ? locales.map((x) => `<xhtml:link rel="alternate" hreflang="${HTML_LANG[x]}" href="${SITE_URL}${localePath(x, path)}"/>`).join('') : ''}</url>`)).join('')}</urlset>`)

export async function sitemapIndex() {
  const [total] = await pub((q) => q<{ n: number }>(`select count(*)::int as n ${LISTED}`))
  const names = ['pages', 'games', ...Array.from({ length: pages(total!.n, PER_FILE) }, (_, i) => `builds-${i + 1}`), 'guides', ...(await games()).map((g) => `items-${g.slug}`)]
  return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${names.map((n) => `<sitemap><loc>${SITE_URL}/sitemaps/${n}.xml</loc></sitemap>`).join('')}</sitemapindex>`)
}
/** Lists exactly the pages that allow indexing. */
export async function sitemapPart(file: string): Promise<Response> {
  const name = file.replace(/\.xml$/, '')
  if (name === 'pages') return urls(['/', '/games', '/builds', '/guides', '/methodology', '/sources', '/privacy', '/terms', '/contact'].map((path) => ({ path })))
  if (name === 'games') return urls((await games()).flatMap((g) => ['', '/builds', '/builder', '/simulator', '/optimizer', '/compare', '/items', ...(tierSpecs[g.slug] ? ['/tier-list'] : [])].map((s) => ({ path: `/games/${g.slug}${s}` }))))
  const part = Number(/^builds-([1-9]\d{0,3})$/.exec(name)?.[1])
  if (part) {
    const list = await pub((q) => q<Entry>(`select '/games/' || b.game_slug || '/builds/' || b.slug as path, b.updated_at as at ${LISTED} order by b.game_slug, b.slug limit ${PER_FILE} offset $1`, [(part - 1) * PER_FILE]))
    return list.length ? urls(list) : new Response('Not found', { status: 404 })
  }
  if (name === 'guides') return urls((await pub((q) => q<Entry>(`select '/games/' || x.game_slug || '/guides/' || x.slug as path, x.updated_at as at from guides x join games g on g.slug = x.game_slug where g.status = 'available' and x.published`))).map((e) => ({ ...e, locales: ['en'] })))
  const game = /^items-([a-z0-9-]+)$/.exec(name)?.[1]
  const open = game ? await pub(async (q) => ((await q(`select 1 from games where slug = $1 and status = 'available'`, [game])).length ? [...(await readItems(q, game)).all.values()] : [])) : []
  const rows = open.filter((x) => !x.removed).slice(0, 15000).map((x): Entry => ({ path: `/games/${game}/items/${x.item.id}`, at: new Date(x.at) }))
  return rows.length ? urls(rows) : new Response('Not found', { status: 404 })
}

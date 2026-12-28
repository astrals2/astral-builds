import 'server-only'
import { SITE_URL } from '@/lib/url'
import { sitemapEntries, sitemapNames, toIndex, toUrlset } from '@/modules/sitemap'
import { getDb } from './db'

/** The CDN keeps the answer, so crawlers rarely reach the database. A new build is listed within these hours. */
const xml = (body: string, hours: number) => new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': `public, max-age=0, s-maxage=${hours * 3600}, stale-while-revalidate=604800` } })

export const sitemapIndex = async () => xml(toIndex(await sitemapNames(await getDb(), { catalogueOnly: true }), SITE_URL), 1)
export async function sitemapPart(file: string): Promise<Response> {
  const list = file.endsWith('.xml') ? await sitemapEntries(await getDb(), file.slice(0, -4), { catalogueOnly: true }) : null
  return list ? xml(toUrlset(list, SITE_URL), 12) : new Response('Not found', { status: 404 })
}

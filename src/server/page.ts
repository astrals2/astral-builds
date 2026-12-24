import 'server-only'
import type { Metadata } from 'next'
import { unstable_cache } from 'next/cache'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'
import { gameArt } from '@/assets'
import { listing } from '@/core/browse'
import { getT, HTML_LANG, isLocale, LOCALES, localePath, type Locale, type T } from '@/lib/i18n'
import { SITE_URL } from '@/lib/url'
import { getAdapter } from '@/games/registry'
import { getGame } from '@/modules/items'
import { pub } from './db'
import { currentUser } from './session'

export type Search = Promise<Record<string, string | string[] | undefined>>
export type Params<K extends string = never> = Promise<{ locale: string } & Record<K, string>>
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''
export const pageNo = (v: string | string[] | undefined) => listing({ page: v }, []).page
export const loc = (l: string): T => { if (!isLocale(l)) notFound(); return getT(l) }

interface MetaOptions {
  title: string; description?: string
  /** False: visitors can open the page, and crawlers follow its links but do not list it. */
  index?: boolean
  /** The text exists in English only. Every language then points to the English address. */
  english?: boolean
  /** What sets this page of a list apart: `?page=2`. */
  query?: string
  /** For the picture shown when the page is shared. */
  image?: { url: string; alt?: string } | null
}
/** Canonical address, language alternates and share data for one page. */
export function meta(t: T, path: string, { title, description, index = true, english, query = '', image }: MetaOptions): Metadata {
  const at = (l: Locale) => SITE_URL + localePath(l, path) + query, url = at(english ? 'en' : t.locale), languages = english ? undefined : { ...Object.fromEntries(LOCALES.map((l) => [HTML_LANG[l], at(l)])), 'x-default': at('en') }
  return {
    // An address may ask to be left out or name a better one, not both.
    title, description, ...(index ? { alternates: { canonical: url, languages } } : { robots: { index: false, follow: true } }),
    openGraph: { title, description, url, siteName: 'Astral Builds', type: 'website', locale: HTML_LANG[t.locale], images: [image ?? { url: `${SITE_URL}/og.png`, width: 1200, height: 630, alt: 'Astral Builds' }] }, twitter: { card: 'summary_large_image' },
  }
}
/** The game's own art, for sharing. */
export function gameImage(slug: string, name: string) { const art = gameArt(slug), url = art?.banner ?? art?.hero ?? art?.capsule; return url ? { url, alt: name } : null }

/** Pages of a game carry this tag, so a change empties the cache of that game and leaves the others. */
export const gameTag = (slug: string) => `game:${slug}`
/** Cached pages that show several games. */
export const SHARED_PAGES = ['/[locale]/creators/[handle]', '/[locale]/guides', '/[locale]/sources', '/[locale]/series/[series]']
// Two servers, or two runs of one, may read different databases.
const RUN = process.env.VERCEL_DEPLOYMENT_ID ?? String(process.pid)
export const gameOr404 = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) notFound()
  const g = await unstable_cache(() => pub((q) => getGame(q, slug)), ['game', RUN, slug], { tags: [gameTag(slug)], revalidate: 604_800 })()
  if (!g) notFound()
  return g
})
/** For tools: the game must have both data and an adapter. */
export async function playable(slug: string) {
  const game = await gameOr404(slug), adapter = getAdapter(slug)
  return adapter && game.versionId ? { game, adapter, versionId: game.versionId } : { game, adapter: null, versionId: null }
}
export async function requireUser(t: T, path: string) {
  const u = await currentUser()
  if (!u) redirect(`${t.href('/login')}?next=${encodeURIComponent(t.href(path))}`)
  return u
}

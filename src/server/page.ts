import 'server-only'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'
import { getT, HTML_LANG, isLocale, LOCALES, localePath, type Locale, type T } from '@/lib/i18n'
import { SITE_URL } from '@/lib/url'
import { getAdapter } from '@/games/registry'
import { getGame } from '@/modules/items'
import { pub } from './db'
import { currentUser } from './session'

export type Search = Promise<Record<string, string | string[] | undefined>>
export type Params<K extends string = never> = Promise<{ locale: string } & Record<K, string>>
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''
export const pageNo = (v: string | string[] | undefined) => Math.min(10_000, Math.max(1, Math.trunc(Number(one(v))) || 1))
export const loc = (l: string): T => { if (!isLocale(l)) notFound(); return getT(l) }

/** Canonical address, language alternates and share data for one page. */
export function meta(t: T, path: string, m: { title: string; description?: string; index?: boolean }): Metadata {
  const url = SITE_URL + t.href(path), all = (l: Locale) => SITE_URL + localePath(l, path)
  return {
    title: m.title, description: m.description, alternates: { canonical: url, languages: { ...Object.fromEntries(LOCALES.map((l) => [HTML_LANG[l], all(l)])), 'x-default': all('en') } },
    openGraph: { title: m.title, description: m.description, url, siteName: 'Astral Builds', type: 'website', locale: HTML_LANG[t.locale] }, twitter: { card: 'summary_large_image' }, ...(m.index === false && { robots: { index: false, follow: true } }),
  }
}
export const gameOr404 = cache(async (slug: string) => { const g = await pub((q) => getGame(q, slug)); if (!g) notFound(); return g })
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

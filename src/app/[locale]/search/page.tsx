import Link from '@/components/link'
import { HIT } from '@/components/hit'
import { LiveForm } from '@/components/live-form'
import { search } from '@/modules/search'
import { getDb } from '@/server/db'
import { loc, meta, one, type Params, type Search } from '@/server/page'
type P = { params: Params; searchParams: Search }
export async function generateMetadata({ params }: P) { const t = loc((await params).locale); return meta(t, '/search', { title: t('Search'), index: false }) }
export default async function SearchPage({ params, searchParams }: P) {
  const t = loc((await params).locale), q = one((await searchParams).q).trim(), hits = await search(await getDb(), q, 60)
  return <><h1>{t('Search')}</h1><LiveForm className="my-6 flex max-w-xl gap-2"><input name="q" className="field" defaultValue={q} aria-label={t('Search games, builds, items and guides')} placeholder={t('Search games, builds, items and guides')} /><button className="btn btn-main">{t('Search')}</button></LiveForm>{q && <p role="status" className="muted mb-2">{hits.length ? t('{n} results', { n: hits.length }) : t('Nothing found for “{q}”.', { q })}</p>}<ul className="search-results max-w-3xl">{hits.map((h) => <li key={h.href} className="flex flex-wrap items-baseline gap-x-3 py-2.5"><Link className="link font-semibold" href={t.href(h.href)}>{h.title}</Link><span className="muted flex-1 text-sm">{h.detail}</span><span className="tag">{t(HIT[h.type])}</span></li>)}</ul></>
}

export const dynamic = 'force-dynamic'

import Link from '@/components/link'
import { notFound } from 'next/navigation'
import { STAGE } from '@/components/guide-list'
import { Crumbs, JsonLd, Markdown } from '@/components/ui'
import { SITE_URL } from '@/lib/url'
import { getGuide } from '@/modules/content'
import { getDb } from '@/server/db'
import { gameImage, gameOr404, loc, meta, type Params } from '@/server/page'
type P = { params: Params<'game' | 'slug'> }
export async function generateMetadata({ params }: P) { const p = await params, t = loc(p.locale), g = await gameOr404(p.game), x = await getGuide(await getDb(), p.game, p.slug); return x ? meta(t, `/games/${g.slug}/guides/${x.slug}`, { title: `${x.title} — ${g.name}`, description: x.summary, index: g.status === 'available', english: true, image: gameImage(g.slug, g.name) }) : {} }
export default async function Guide({ params }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), x = await getGuide(await getDb(), p.game, p.slug)
  if (!x) notFound()
  return <article><Crumbs t={t} items={[[t('Games'), '/games'], [g.name, `/games/${g.slug}`], [t('Guides'), `/games/${g.slug}/guides`], [x.title]]} /><JsonLd data={{ '@context': 'https://schema.org', '@type': 'Article', headline: x.title, description: x.summary, dateModified: x.updatedAt, inLanguage: 'en', url: `${SITE_URL}${t.href(`/games/${g.slug}/guides/${x.slug}`)}`, author: { '@type': 'Organization', name: 'Astral Builds' } }} />
    <h1 className="max-w-[28ch]">{x.title}</h1><p className="mt-2 max-w-[65ch] text-lg">{x.summary}</p><p className="muted mt-2 mb-7 text-sm">{t(STAGE[x.stage])} · {t('updated {date}', { date: t.date(x.updatedAt) })}{x.version && ` · ${x.version}`}{t.locale !== 'en' && ` · ${t('This text is available in English only.')}`}</p><Markdown text={x.body} lang="en" />
    <p className="mt-10"><Link className="btn btn-main" href={t.href(`/games/${g.slug}/simulator`)}>{t('Try it in the simulator')}</Link></p></article>
}

export const generateStaticParams = () => []

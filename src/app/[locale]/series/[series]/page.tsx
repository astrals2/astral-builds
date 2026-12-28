import Link from '@/components/link'
import { notFound } from 'next/navigation'
import { Crumbs } from '@/components/ui'
import { getSeries } from '@/games/series'
import { spansGames } from '@/modules/browse'
import { joinNames } from '@/modules/seo'
import { membersOf } from '@/server/browse'
import { gameOr404, loc, meta, type Params } from '@/server/page'

type P = { params: Params<'series'> }
async function load(params: P['params']) {
  const p = await params, t = loc(p.locale), s = getSeries(p.series)
  if (!s) notFound()
  const games = await Promise.all(s.games.map(gameOr404)), list = (await membersOf(s.slug)).filter(spansGames), path = `/series/${s.slug}`
  return { t, s, games, list, path, title: t('{series} builds by character', { series: s.name }), intro: t('Characters with builds in more than one {series} game. Each page gathers their builds, game by game.', { series: s.name }) }
}
export async function generateMetadata({ params }: P) { const x = await load(params); return meta(x.t, x.path, { title: x.title, description: `${x.intro} ${joinNames(x.t, x.list.slice(0, 4).map((m) => m.name))}.`, index: x.list.length > 0 }) }
export default async function SeriesPage({ params }: P) {
  const { t, s, games, list, title, intro } = await load(params)
  return <><Crumbs t={t} items={[[t('Games'), '/games'], [s.name]]} /><h1>{title}</h1><p className="muted mt-2 max-w-[70ch]">{intro}</p>
    <section className="mt-8"><h2 className="mb-3">{t('Characters')}</h2><ul className="link-columns">{list.map((m) => <li key={m.id}><Link className="link" href={t.href(`/series/${s.slug}/${m.id}`)}>{m.name}</Link> <span className="muted text-sm tabular-nums">{t.num(m.games.reduce((n, g) => n + g.n, 0))}</span></li>)}</ul></section>
    <section className="mt-10"><h2 className="mb-3">{t('Games')}</h2><ul className="browse-links">{games.filter((g) => g.versionId).map((g) => <li key={g.slug}><Link className="btn btn-sm" href={t.href(`/games/${g.slug}`)}>{g.name}</Link></li>)}</ul></section></>
}

export const generateStaticParams = () => []

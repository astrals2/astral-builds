import { itemImages } from '@/assets'
import { Art } from '@/components/art'
import { BuildDigests } from '@/components/build-digest'
import { Crumbs, JsonLd } from '@/components/ui'
import { subjectSlots } from '@/core/browse'
import { getAdapter } from '@/games/registry'
import { getSeries } from '@/games/series'
import { SITE_URL } from '@/lib/url'
import { spansGames } from '@/modules/browse'
import { buildNoun, clip } from '@/modules/seo'
import { buildsOf, membersOf } from '@/server/browse'
import { gameOr404, loc, meta, type Params } from '@/server/page'
import Link from '@/components/link'
import { notFound } from 'next/navigation'

/** One character and its builds in every game of the series. */
type P = { params: Params<'series' | 'entity'> }
async function load(params: P['params']) {
  const p = await params, t = loc(p.locale), s = getSeries(p.series), m = s && (await membersOf(s.slug, p.entity))[0]
  if (!s || !m) notFound()
  const noun = t(buildNoun(getAdapter(m.games[0]!.game)!)), n = m.games.reduce((x, g) => x + g.n, 0), image = (await Promise.all([...m.games].reverse().map((g) => itemImages(g.game)))).map((i) => i[m.id]).find(Boolean)
  // Asking for every game ties this page to their caches: a new build in any of them renews it.
  const games = await Promise.all(m.games.map(async (g) => ({ ...(await gameOr404(g.game)), n: g.n })))
  return { t, s, m, games, noun, n, image, path: `/series/${s.slug}/${m.id}`, heading: t('{name} {noun}', { name: m.name, noun }), intro: t('{n} {name} builds across {games} {series} games. Moves, items and stats change between games, so pick yours.', { n: t.num(n), name: m.name, games: games.length, series: s.name }) }
}
export async function generateMetadata({ params }: P) { const x = await load(params); return meta(x.t, x.path, { title: `${x.heading} — ${x.s.name}`, description: clip(`${x.intro} ${x.games.map((g) => g.name).join(', ')}.`, 200), index: spansGames(x.m), image: x.image ? { url: x.image, alt: x.m.name } : null }) }
export default async function Entity({ params }: P) {
  const { t, s, m, games, image, path, heading, intro } = await load(params)
  const sections = await Promise.all(games.toReversed().map(async (g) => ({ g, rows: await buildsOf(g.slug, 'slots', subjectSlots(getAdapter(g.slug)!).find((x) => x.kinds.includes(s.kind))!.id, m.id) })))
  return <><Crumbs t={t} items={[[t('Games'), '/games'], [s.name, `/series/${s.slug}`], [m.name]]} />
    <JsonLd data={{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: heading, url: SITE_URL + t.href(path), about: sections.map(({ g }) => ({ '@type': 'VideoGame', name: g.name })) }} />
    <div className="item-lead"><Art className="item-portrait" eager src={image} kind={s.kind} alt={m.name} /><div><h1>{heading}</h1><p className="muted mt-1 max-w-[70ch]">{intro}</p></div></div>
    <nav aria-label={t('Games')} className="mt-6"><ul className="browse-links">{sections.map(({ g }) => <li key={g.slug}><a className="btn btn-sm" href={`#${g.slug}`}>{g.name} <span className="muted tabular-nums">{t.num(g.n)}</span></a></li>)}</ul></nav>
    <div className="mt-9 flex min-w-0 flex-col gap-10">{sections.map(({ g, rows }) => <section key={g.slug} id={g.slug}><h2 className="mb-1">{g.name}</h2><p className="mb-3"><Link className="link" href={t.href(`/games/${g.slug}/items/${m.id}`)}>{t('{name} stats and data in {game}', { name: m.name, game: g.name })}</Link></p><BuildDigests t={t} game={g.slug} rows={rows} full={3} skip={m.id} /></section>)}</div></>
}

export const generateStaticParams = () => []

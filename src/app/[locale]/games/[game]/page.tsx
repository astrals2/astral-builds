import Link from 'next/link'
import { BrowseLinks } from '@/components/build-digest'
import { BuildTable } from '@/components/build-table'
import { Track } from '@/components/track'
import { Crumbs, Empty, JsonLd } from '@/components/ui'
import { subjectSlots } from '@/core/browse'
import { getAdapter } from '@/games/registry'
import { seriesOf } from '@/games/series'
import { SITE_URL } from '@/lib/url'
import { hubs } from '@/modules/browse'
import { listBuilds } from '@/modules/builds'
import { listGuides } from '@/modules/content'
import { facets, listSources } from '@/modules/items'
import { buildNoun, gameDescription, gameTitle } from '@/modules/seo'
import { countsOf, namesOf } from '@/server/browse'
import { getDb, pub } from '@/server/db'
import { gameImage, gameOr404, loc, meta, type Params } from '@/server/page'

/** The characters, weapons or classes with most builds. The rest are in the lists. */
async function subjects(game: string) {
  const a = getAdapter(game)!, c = await countsOf(game), names = await namesOf(game), top = new Map<string, number>()
  for (const s of subjectSlots(a)) for (const e of c.entries(s.id)) if (names.has(e.value)) top.set(e.value, (top.get(e.value) ?? 0) + e.n)
  return [...top].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, 48).map(([id, n]) => ({ id, n, name: names.get(id)! })).sort((x, y) => x.name.localeCompare(y.name, 'en'))
}
export async function generateMetadata({ params }: { params: Params<'game'> }) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), a = getAdapter(g.slug), c = a && g.versionId ? await countsOf(g.slug) : null, all = a && c ? hubs(a, c) : [], best = all.some((h) => h.facet.from === 'inputs') ? all.filter((h) => h.facet.id === all.find((x) => x.facet.from === 'inputs')!.facet.id) : all
  return meta(t, `/games/${g.slug}`, { title: a ? gameTitle(t, g.name, buildNoun(a)) : g.name, description: gameDescription(t, g.name, c?.total ?? 0, best.slice(0, 6).map((h) => t.any(h.value.label))), index: g.status === 'available', image: gameImage(g.slug, g.name) })
}
export default async function Game({ params }: { params: Params<'game'> }) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), a = getAdapter(g.slug), base = `/games/${g.slug}`, crumbs = <Crumbs t={t} items={[[t('Games'), '/games'], [g.name]]} />
  if (!g.versionId || !a) return <>{crumbs}<h1 className="sr-only">{g.name}</h1><Empty title={g.status === 'legacy' ? t('This game is discontinued') : t('There is no data for this game yet')} action={<><Link className="btn" href={t.href('/games?status=available')}>{t('See available games')}</Link><Link className="btn" href={t.href('/contact')}>{t('Suggest a source')}</Link></>}><p>{t.any(g.note)}</p><p className="mt-2">{t('We do not publish builds or numbers without a source we can check.')}</p></Empty></>
  const series = seriesOf(g.slug), [counts, top, builds, guides, f, sources] = await Promise.all([countsOf(g.slug), subjects(g.slug), listBuilds(await getDb(), null, { game: g.slug }), pub((q) => listGuides(q, g.slug)), pub((q) => facets(q, g.slug)), pub((q) => listSources(q, g.slug))])
  const tools = [['/builder', 'Builder', 'Put a build together and see every number as you go.'], ['/simulator', 'Simulator', 'Change one thing and see what it does to the result.'], ['/optimizer', 'Optimizer', 'Let a search find the best setup for a goal, using only items you own if you like.'], ['/compare', 'Compare', 'Put up to four builds side by side.']] as const
  const all = hubs(a, counts)
  return <><JsonLd data={{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: t('{game} builds and tools', { game: g.name }), url: SITE_URL + t.href(base), about: { '@type': 'VideoGame', name: g.name, url: SITE_URL + t.href(base) } }} /><Track event="game_view" subject={g.slug} />{crumbs}<div className="flex flex-wrap items-center justify-between gap-4"><h1>{t('{game} builds and tools', { game: g.name })}</h1><Link className="btn btn-main" href={t.href(base + '/builder')}>{t('Builder')}</Link></div>
    <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-10">
        <section><div className="mb-3 flex items-baseline justify-between"><h2>{t('Builds')}</h2><Link className="link" href={t.href(`${base}/builds`)}>{t('See all builds')}</Link></div>{builds.rows.length ? <BuildTable t={t} rows={builds.rows.slice(0, 10)} showGame={false} /> : <Empty title={t('No builds yet')} action={<Link className="btn btn-main" href={t.href(`${base}/builder`)}>{t('Create the first one')}</Link>} />}</section>
        {(all.length > 0 || top.length > 1) && <section className="flex flex-col gap-5"><h2>{t('Browse builds')}</h2><BrowseLinks t={t} base={base} list={all} heading="h3" />
          {top.length > 1 && <section><h3 className="mb-2">{subjectSlots(a).map((s) => t.any(s.label)).slice(0, 1)}</h3><ul className="link-columns">{top.map((x) => <li key={x.id}><Link className="link" href={t.href(`${base}/items/${x.id}`)}>{x.name}</Link> <span className="muted text-sm tabular-nums">{t.num(x.n)}</span></li>)}</ul></section>}
          {series && <p><Link className="link font-semibold" href={t.href(`/series/${series.slug}`)}>{t('{series} builds by character', { series: series.name })}</Link></p>}</section>}
        <section><h2 className="mb-3">{t('Tools')}</h2><dl className="hub-tools">{tools.map(([h, l, d]) => <div key={h} className="relative"><dt><Link className="link font-semibold" href={t.href(base + h)}>{t(l)}</Link></dt><dd className="muted">{t(d)}</dd></div>)}</dl></section>
        {guides.length > 0 && <section><h2 className="mb-3">{t('Guides')}</h2><ul className="flex flex-col gap-3">{guides.map((x) => <li key={x.slug}><Link className="link font-semibold" href={t.href(`${base}/guides/${x.slug}`)}>{x.title}</Link><p className="muted">{x.summary}</p></li>)}</ul></section>}
      </div>
      <aside className="flex min-w-0 flex-col gap-8">
        <section><h2 className="mb-2">{t('Items')}</h2><ul className="readout divide-y">{f.kinds.map((k) => <li key={k.v}><Link className="flex justify-between gap-3 rounded-md px-3 py-2 no-underline hover:bg-raised" href={t.href(`${base}/items?kind=${k.v}`)}><span>{t.any(a.kinds[k.v] ?? k.v)}</span><span className="muted tabular-nums">{t.num(k.n)}</span></Link></li>)}</ul></section>
        <section><h2 className="mb-2">{t('What this does not cover')}</h2><ul className="muted list-disc ps-5">{a.limitations.map((l) => <li key={l}>{l}</li>)}</ul></section>
        <section><h2 className="mb-2">{t('Sources')}</h2><ul className="flex flex-col gap-2">{sources.map((s) => <li key={s.id}><a className="link" href={s.url} rel="noopener noreferrer" target="_blank">{s.name}</a><span className="muted block text-sm">{t('Checked {date}', { date: t.date(s.verifiedAt) })}</span></li>)}</ul></section>
      </aside>
    </div></>
}

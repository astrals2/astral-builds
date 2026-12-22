import Link from 'next/link'
import { BuildTable } from '@/components/build-table'
import { Track } from '@/components/track'
import { Crumbs, Empty } from '@/components/ui'
import { getAdapter } from '@/games/registry'
import { listBuilds } from '@/modules/builds'
import { listGuides } from '@/modules/content'
import { facets, listSources } from '@/modules/items'
import { getDb, pub } from '@/server/db'
import { gameOr404, loc, meta, type Params } from '@/server/page'

export async function generateMetadata({ params }: { params: Params<'game'> }) { const p = await params, t = loc(p.locale), g = await gameOr404(p.game); return meta(t, `/games/${g.slug}`, { title: g.name, description: t('{game} builds, simulator, optimizer and item data, with sources.', { game: g.name }), index: g.status === 'available' }) }
export default async function Game({ params }: { params: Params<'game'> }) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), a = getAdapter(g.slug), base = `/games/${g.slug}`, crumbs = <Crumbs t={t} items={[[t('Games'), '/games'], [g.name]]} />
  if (!g.versionId || !a) return <>{crumbs}<h1 className="sr-only">{g.name}</h1><Empty title={g.status === 'legacy' ? t('This game is discontinued') : t('There is no data for this game yet')} action={<><Link className="btn" href={t.href('/games?status=available')}>{t('See available games')}</Link><Link className="btn" href={t.href('/contact')}>{t('Suggest a source')}</Link></>}><p>{t.any(g.note)}</p><p className="mt-2">{t('We do not publish builds or numbers without a source we can check.')}</p></Empty></>
  const [builds, guides, f, sources] = await Promise.all([listBuilds(await getDb(), null, { game: g.slug }), pub((q) => listGuides(q, g.slug)), pub((q) => facets(q, g.slug)), pub((q) => listSources(q, g.slug))])
  const tools = [['/builder', 'Builder', 'Put a build together and see every number as you go.'], ['/simulator', 'Simulator', 'Change one thing and see what it does to the result.'], ['/optimizer', 'Optimizer', 'Let a search find the best setup for a goal, using only items you own if you like.'], ['/compare', 'Compare', 'Put up to four builds side by side.']] as const
  return <><Track event="game_view" subject={g.slug} />{crumbs}<div className="flex flex-wrap items-center justify-between gap-4"><h1>{t('{game} builds and tools', { game: g.name })}</h1><Link className="btn btn-main" href={t.href(base + '/builder')}>{t('Builder')}</Link></div>
    <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-10">
        <section><div className="mb-3 flex items-baseline justify-between"><h2>{t('Builds')}</h2><Link className="link" href={t.href(`${base}/builds`)}>{t('See all builds')}</Link></div>{builds.rows.length ? <BuildTable t={t} rows={builds.rows.slice(0, 10)} showGame={false} /> : <Empty title={t('No builds yet')} action={<Link className="btn btn-main" href={t.href(`${base}/builder`)}>{t('Create the first one')}</Link>} />}</section>
        <section><h2 className="mb-3">{t('Tools')}</h2><dl className="divide-y border-y">{tools.map(([h, l, d]) => <div key={h} className="grid gap-x-6 py-3 sm:grid-cols-[9rem_1fr]"><dt><Link className="link font-semibold" href={t.href(base + h)}>{t(l)}</Link></dt><dd className="muted">{t(d)}</dd></div>)}</dl></section>
        {guides.length > 0 && <section><h2 className="mb-3">{t('Guides')}</h2><ul className="flex flex-col gap-3">{guides.map((x) => <li key={x.slug}><Link className="link font-semibold" href={t.href(`${base}/guides/${x.slug}`)}>{x.title}</Link><p className="muted">{x.summary}</p></li>)}</ul></section>}
      </div>
      <aside className="flex min-w-0 flex-col gap-8">
        <section><h2 className="mb-2">{t('Items')}</h2><ul className="readout divide-y">{f.kinds.map((k) => <li key={k.v}><Link className="flex justify-between gap-3 rounded-md px-3 py-2 no-underline hover:bg-raised" href={t.href(`${base}/items?kind=${k.v}`)}><span>{t.any(a.kinds[k.v] ?? k.v)}</span><span className="muted tabular-nums">{t.num(k.n)}</span></Link></li>)}</ul></section>
        <section><h2 className="mb-2">{t('What this does not cover')}</h2><ul className="muted list-disc ps-5">{a.limitations.map((l) => <li key={l}>{l}</li>)}</ul></section>
        <section><h2 className="mb-2">{t('Sources')}</h2><ul className="flex flex-col gap-2">{sources.map((s) => <li key={s.id}><a className="link" href={s.url} rel="noopener noreferrer" target="_blank">{s.name}</a><span className="muted block text-sm">{t('Checked {date}', { date: t.date(s.verifiedAt) })}</span></li>)}</ul></section>
      </aside>
    </div></>
}

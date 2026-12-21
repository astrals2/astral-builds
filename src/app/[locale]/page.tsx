import { ArrowRight } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { BuildTable } from '@/components/build-table'
import { Cells, Delta, fmt, Freshness, JsonLd, Prov, Status } from '@/components/ui'
import { SITE_URL } from '@/lib/url'
import { getBuild, listBuilds } from '@/modules/builds'
import { listGames } from '@/modules/items'
import { buildView } from '@/server/build-view'
import { getDb, pub } from '@/server/db'
import { loc, meta, type Params } from '@/server/page'

const EXAMPLE = ['warframe', 'soma-prime-sustained-damage'] as const
export async function generateMetadata({ params }: { params: Params }) {
  const t = loc((await params).locale)
  return { ...meta(t, '/', { title: 'Astral Builds', description: t('Game builds with the maths shown: what each item adds, where the data came from and how sure we are.') }), title: { absolute: `Astral Builds: ${t('Builds you can check')}` } }
}
export default async function Home({ params }: { params: Params }) {
  const t = loc((await params).locale), db = await getDb()
  const [games, build, recent] = await Promise.all([pub(listGames), getBuild(db, null, ...EXAMPLE), listBuilds(db, null, {})])
  const ready = games.filter((g) => g.status === 'available' || g.status === 'in_development'), v = build && (await buildView(build.game, build.config, build.method?.objective))
  return <div className="flex flex-col gap-14">
    <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Astral Builds', url: SITE_URL }} />
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <section>
        <h1 className="text-[2.3rem]">{t('Builds you can check')}</h1>
        <p className="muted mt-3 max-w-[62ch] text-lg">{t('Every number shows its formula, its source and what it leaves out. Here is one build, opened up.')}</p>
        {build && v && <article className="mt-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2><Link className="link" href={t.href(`/games/${build.game}/builds/${build.slug}`)}>{build.title}</Link></h2><Freshness t={t} f={build.freshness} /></div>
          <p className="mt-1 mb-3 tabular-nums"><strong>{fmt(t, v.result.metrics[v.metric.id], v.metric)}</strong> {t.any(v.metric.label)} <Prov t={t} p={v.metric.provenance} /> <span className="muted">{build.gameName}, {build.versionLabel}</span></p>
          <div className="panel scroll-x"><table className="data"><thead><tr><th>{t('Item')}</th><th>{t('Effect')}</th><th className="w-1/4 max-sm:hidden">{t('Lost if you remove it')}</th><th className="num"><span className="sm:hidden">{t('Lost if you remove it')}</span><span className="max-sm:hidden">%</span></th></tr></thead><tbody>{v.worth.filter((c) => c.loss > 1e-9).map((c) => <tr key={c.slot}><th scope="row"><Link className="link" href={t.href(`/games/${build.game}/items/${c.itemId}`)}>{c.name}</Link></th><td className="muted">{v.index.get(c.itemId)?.effects.join(', ')}</td><td className="max-sm:hidden"><Cells value={c.loss} /></td><td className="num"><Delta t={t} v={-c.loss} /></td></tr>)}</tbody></table></div>
          <div className="mt-4 flex flex-wrap gap-2"><Link className="btn btn-main" href={t.href(`/games/${build.game}/simulator?from=${build.slug}`)}>{t('Change it in the simulator')}</Link><Link className="btn" href={t.href(`/games/${build.game}/builds/${build.slug}`)}>{t('See the working')}</Link></div>
        </article>}
      </section>
      <section><h2 className="mb-3">{t('Games with data')}</h2>
        <ul className="panel divide-y">{ready.map((g) => <li key={g.slug}><Link href={t.href(`/games/${g.slug}`)} className="flex flex-wrap items-baseline gap-x-3 rounded-md px-4 py-3 no-underline hover:bg-raised"><span className="flex-1 font-semibold">{g.name}</span>{g.status !== 'available' && <Status t={t} s={g.status} />}<span className="muted w-full text-sm tabular-nums">{t('{items} items, {builds} builds', { items: t.num(g.items), builds: g.builds })}</span></Link></li>)}</ul>
        <p className="mt-3"><Link className="link inline-flex items-center gap-1" href={t.href('/games')}>{t('All {n} games and what each one is waiting for', { n: games.length })}<ArrowRight size={15} aria-hidden /></Link></p>
      </section>
    </div>
    <section><div className="mb-3 flex items-baseline justify-between gap-3"><h2>{t('Latest builds')}</h2><Link className="link" href={t.href('/builds')}>{t('See all builds')}</Link></div><BuildTable t={t} rows={recent.rows.slice(0, 8)} /></section>
  </div>
}

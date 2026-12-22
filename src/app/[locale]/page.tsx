import { gameArt, itemImages } from '@/assets'
import { Art } from '@/components/art'
import { GameCover, coverOrder } from '@/components/game-cover'
import { ArrowRight } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { BuildTable } from '@/components/build-table'
import { Cells, Delta, fmt, Freshness, JsonLd, Prov } from '@/components/ui'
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
  const images = build ? await itemImages(build.game) : {}
  return <div className="flex min-w-0 flex-col gap-10">
    <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Astral Builds', url: SITE_URL }} />
    <section className="min-w-0">
        <div className="banner showcase"><Art gameName={build?.gameName} eager src={build ? gameArt(build.game)?.banner : undefined} /><div className="showcase-copy">
        <h1 className="text-[clamp(2rem,4vw,3.5rem)]">{t('Builds you can check')}</h1>
        <p className="muted mt-3 max-w-[62ch] text-lg">{t('Every number shows its formula, its source and what it leaves out. Here is one build, opened up.')}</p>
        <Link className="btn btn-main mt-5" href={t.href('/games?status=available')}>{t('Choose a game')}<ArrowRight aria-hidden /></Link></div></div>
        {build && v && <article className="mt-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2><Link className="link" href={t.href(`/games/${build.game}/builds/${build.slug}`)}>{build.title}</Link></h2><Freshness t={t} f={build.freshness} /></div>
          <p className="mt-1 mb-3 tabular-nums"><strong>{fmt(t, v.result.metrics[v.metric.id], v.metric)}</strong> {t.any(v.metric.label)} <Prov t={t} p={v.metric.provenance} /> <span className="muted">{build.gameName}, {build.versionLabel}</span></p>
          <div className="panel scroll-x"><table className="data"><thead><tr><th>{t('Item')}</th><th>{t('Effect')}</th><th className="w-1/4 max-sm:hidden">{t('Lost if you remove it')}</th><th className="num"><span className="sm:hidden">{t('Lost if you remove it')}</span><span className="max-sm:hidden">%</span></th></tr></thead><tbody>{v.worth.filter((c) => c.loss > 1e-9).map((c) => <tr key={c.slot}><th scope="row"><Art kind={v.index.get(c.itemId)?.kind ?? ''} src={images[c.itemId]} className="thumbnail float-left me-2" /><Link className="link" href={t.href(`/games/${build.game}/items/${c.itemId}`)}>{c.name}</Link></th><td className="muted">{v.index.get(c.itemId)?.effects.join(', ')}</td><td className="max-sm:hidden"><Cells value={c.loss} /></td><td className="num"><Delta t={t} v={-c.loss} /></td></tr>)}</tbody></table></div>
          <div className="mt-4 flex flex-wrap gap-2"><Link className="btn btn-main" href={t.href(`/games/${build.game}/simulator?from=${build.slug}`)}>{t('Change it in the simulator')}</Link><Link className="btn" href={t.href(`/games/${build.game}/builds/${build.slug}`)}>{t('See the working')}</Link></div>
        </article>}
      </section>
      <section><h2 className="mb-3">{t('Games with data')}</h2>
        <ul className="rack">{ready.sort((a,b) => coverOrder(a) - coverOrder(b)).map((g) => <GameCover game={g} t={t} key={g.slug} />)}</ul>
        <p className="mt-3"><Link className="link inline-flex items-center gap-1" href={t.href('/games')}>{t('All {n} games and what each one is waiting for', { n: games.length })}<ArrowRight size={15} aria-hidden /></Link></p>
      </section>
    <section><div className="mb-3 flex items-baseline justify-between gap-3"><h2>{t('Latest builds')}</h2><Link className="link" href={t.href('/builds')}>{t('See all builds')}</Link></div><BuildTable t={t} rows={recent.rows.slice(0, 8)} /></section>
  </div>
}

import { gameArt, itemImages } from '@/assets'
import { Art } from '@/components/art'
import { GameLauncher } from '@/components/game-launcher'
import Link from '@/components/link'
import { BuildTable } from '@/components/build-table'
import { Cells, Delta, fmt, Freshness, JsonLd, Prov } from '@/components/ui'
import { SITE_URL } from '@/lib/url'
import { newSeed, shuffle } from '@/lib/shuffle'
import { homeTitle } from '@/modules/seo'
import { getBuild, listBuilds } from '@/modules/builds'
import { listGames } from '@/modules/items'
import { buildView } from '@/server/build-view'
import { getDb } from '@/server/db'
import { loc, meta, type Params } from '@/server/page'

/** Cached for a day, which is also how often the mix of builds changes. */
export const revalidate = 86400
const EXAMPLE = ['warframe', 'soma-prime-sustained-damage'] as const
export async function generateMetadata({ params }: { params: Params }) {
  const t = loc((await params).locale)
  return { ...meta(t, '/', { title: homeTitle(t), description: t('Game builds with the maths shown: what each item adds, where the data came from and how sure we are.') }), title: { absolute: homeTitle(t) } }
}
export default async function Home({ params }: { params: Params }) {
  const t = loc((await params).locale), db = await getDb()
  const games = listGames(), [build, recent] = await Promise.all([getBuild(db, null, ...EXAMPLE), listBuilds(db, null, { sort: 'mixed', seed: newSeed(), catalogueOnly: true })])
  const ready = shuffle(games.filter((g) => g.versionId)), v = build && (await buildView(build.game, build.config, build.method?.objective))
  const images = build ? await itemImages(build.game) : {}
  return <div className="flex min-w-0 flex-col gap-10">
    <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Astral Builds', url: SITE_URL }} />
    <GameLauncher backdrop={build ? gameArt(build.game)?.banner ?? gameArt(build.game)?.hero ?? gameArt(build.game)?.capsule : undefined}
      games={ready.map(({ name, slug, status, items, builds }) => ({ name, slug, status, items, builds, capsule:gameArt(slug)?.capsule }))} />
    {build && v && <section><h2 className="section-title">{t('Featured build')}</h2><article className="featured">
          <div className="feature-intro">
            <Art className="feature-art" src={gameArt(build.game)?.capsule} gameName={build.gameName} />
            <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2><Link className="link" href={t.href(`/games/${build.game}/builds/${build.slug}`)}>{build.title}</Link></h2><Freshness t={t} f={build.freshness} /></div>
          <p className="mt-1 mb-3 tabular-nums"><strong>{fmt(t, v.result.metrics[v.metric.id], v.metric)}</strong> {t.any(v.metric.label)} <Prov t={t} p={v.metric.provenance} /> <span className="muted">{build.gameName}, {build.versionLabel}</span></p>
          </div></div>
          <ul className="feature-items">{v.worth.filter((c) => c.loss > 1e-9).map((c) =>
            <li key={c.slot}><Link href={t.href(`/games/${build.game}/items/${c.itemId}`)}>
              <Art kind={v.index.get(c.itemId)?.kind ?? ''} src={images[c.itemId]} className="feature-icon" />
              <strong>{c.name}</strong></Link>
              <span className="muted text-sm">{v.index.get(c.itemId)?.effects.join(', ')}</span>
              <span className="feature-loss"><span>{t('Lost if you remove it')}</span><Delta t={t} v={-c.loss} /></span>
              <Cells value={c.loss} />
            </li>)}</ul>
          <div className="mt-4 flex flex-wrap gap-2"><Link className="btn btn-main" href={t.href(`/games/${build.game}/simulator?from=${build.slug}`)}>{t('Change it in the simulator')}</Link><Link className="btn" href={t.href(`/games/${build.game}/builds/${build.slug}`)}>{t('See the working')}</Link></div>
        </article></section>}
    <section><div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="section-title">{t('Builds to explore')}</h2><Link className="link" href={t.href('/builds')}>{t('See all builds')}</Link></div><BuildTable t={t} rows={recent.rows.slice(0, 6)} /></section>
  </div>
}

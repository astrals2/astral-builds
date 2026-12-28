import Link from '@/components/link'
import { BuildCatalog, FILTERS } from '@/components/build-catalog'
import { BrowseLinks } from '@/components/build-digest'
import { Crumbs } from '@/components/ui'
import { listing } from '@/core/browse'
import { getAdapter } from '@/games/registry'
import { hubs } from '@/modules/browse'
import { countsOf } from '@/server/browse'
import { gameImage, gameOr404, loc, meta, type Params, type Search } from '@/server/page'
type P = { params: Params<'game'>; searchParams: Search }
export async function generateMetadata({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), l = listing(await searchParams, FILTERS), page = l.page > 1 ? ` (${t('Page {page}', { page: l.page })})` : ''
  return meta(t, `/games/${g.slug}/builds`, { title: t('All {name} builds', { name: g.name }) + page, description: t('{game} builds with the maths shown, data status and origin.', { game: g.name }) + page, index: g.status === 'available' && g.builds > 0 && !l.filtered, query: l.query, image: gameImage(g.slug, g.name) })
}
export default async function Builds({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), a = getAdapter(g.slug), list = a && g.builds > 0 ? hubs(a, await countsOf(g.slug)) : []
  return <><Crumbs t={t} items={[[t('Games'), '/games'], [g.name, `/games/${g.slug}`], [t('Builds')]]} /><div className="flex flex-wrap items-center justify-between gap-3"><h1>{t('{game} builds', { game: g.name })}</h1><Link className="btn btn-main" href={t.href(`/games/${g.slug}/builder`)}>{t('Create a build')}</Link></div><BuildCatalog t={t} s={await searchParams} game={g.slug} path={`/games/${g.slug}/builds`} />
    {list.length > 0 && <div className="mt-10 flex flex-col gap-6"><BrowseLinks t={t} base={`/games/${g.slug}`} list={list} /></div>}</>
}

export const dynamic = 'force-dynamic'

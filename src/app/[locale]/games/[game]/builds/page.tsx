import Link from 'next/link'
import { BuildCatalog } from '@/components/build-catalog'
import { Crumbs } from '@/components/ui'
import { gameOr404, loc, meta, type Params, type Search } from '@/server/page'
type P = { params: Params<'game'>; searchParams: Search }
export async function generateMetadata({ params, searchParams }: P) { const p = await params, t = loc(p.locale), g = await gameOr404(p.game); return meta(t, `/games/${g.slug}/builds`, { title: t('{game} builds', { game: g.name }), description: t('{game} builds with the maths shown, data status and origin.', { game: g.name }), index: g.status === 'available' && g.builds > 0 && Object.keys(await searchParams).length === 0 }) }
export default async function Builds({ params, searchParams }: P) { const p = await params, t = loc(p.locale), g = await gameOr404(p.game); return <><Crumbs t={t} items={[[t('Games'), '/games'], [g.name, `/games/${g.slug}`], [t('Builds')]]} /><div className="flex flex-wrap items-center justify-between gap-3"><h1>{t('{game} builds', { game: g.name })}</h1><Link className="btn btn-main" href={t.href(`/games/${g.slug}/builder`)}>{t('Create a build')}</Link></div><BuildCatalog t={t} s={await searchParams} game={g.slug} path={`/games/${g.slug}/builds`} /></> }

export const dynamic = 'force-dynamic'

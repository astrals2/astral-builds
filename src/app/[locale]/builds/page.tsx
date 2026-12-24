import { BuildCatalog, FILTERS } from '@/components/build-catalog'
import { listing } from '@/core/browse'
import { loc, meta, type Params, type Search } from '@/server/page'
type P = { params: Params; searchParams: Search }
// Only the first page is listed: the order changes daily, and every build is also in the fixed list of its game.
export async function generateMetadata({ params, searchParams }: P) { const t = loc((await params).locale), l = listing(await searchParams, FILTERS); return meta(t, '/builds', { title: t('Builds'), description: t('Builds from every supported game, with data status and origin.'), index: !l.filtered && l.page === 1 }) }
export default async function Builds({ params, searchParams }: P) { const t = loc((await params).locale); return <><h1>{t('Builds')}</h1><p className="muted mt-2 max-w-[70ch]">{t('“Data optimized” means a search found it for one stated goal. Nobody has play-tested those unless a comment says so.')}</p><BuildCatalog t={t} s={await searchParams} path="/builds" /></> }

export const dynamic = 'force-dynamic'

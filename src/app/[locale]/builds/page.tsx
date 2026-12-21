import { BuildCatalog } from '@/components/build-catalog'
import { loc, meta, type Params, type Search } from '@/server/page'
export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: Search }) { const t = loc((await params).locale); return meta(t, '/builds', { title: t('Builds'), description: t('Builds from every supported game, with data status and origin.'), index: Object.keys(await searchParams).length === 0 }) }
export default async function Builds({ params, searchParams }: { params: Params; searchParams: Search }) { const t = loc((await params).locale); return <><h1>{t('Builds')}</h1><p className="muted mt-2 max-w-[70ch]">{t('“Computed by the platform” means a search found it for one stated goal. Nobody has play-tested those unless a comment says so.')}</p><BuildCatalog t={t} s={await searchParams} path="/builds" /></> }

export const dynamic = 'force-dynamic'

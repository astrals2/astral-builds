import Link from '@/components/link'
import { BuildTable } from '@/components/build-table'
import { Empty, Pager } from '@/components/ui'
import { listBuilds } from '@/modules/builds'
import { getDb } from '@/server/db'
import { loc, meta, pageNo, requireUser, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/favorites', { title: t('Favourites'), index: false }) }
export default async function Page({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = loc((await params).locale), user = await requireUser(t, '/favorites'), db = await getDb()
  const r = await listBuilds(db, user.id, { favoritesOf: user.id, page: pageNo((await searchParams).page) })
  return <><h1 className="mb-6">{t('Favourites')}</h1>{r.rows.length ? <BuildTable t={t} rows={r.rows} /> : <Empty title={t('No favourites yet')} action={<Link className="btn btn-main" href={t.href('/builds')}>{t('See all builds')}</Link>}>{t('Use the heart on a build to keep it here. Only you see this list.')}</Empty>}<Pager t={t} page={r.page} pages={r.pages} link={(n) => t.href(`/favorites?page=${n}`)} /></>
}

export const dynamic = 'force-dynamic'

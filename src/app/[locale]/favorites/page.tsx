import Link from 'next/link'
import { BuildTable } from '@/components/build-table'
import { Empty } from '@/components/ui'
import { listBuilds } from '@/modules/builds'
import { getDb } from '@/server/db'
import { loc, meta, requireUser, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/favorites', { title: t('Favourites'), index: false }) }
export default async function Page({ params }: { params: Params }) {
  const t = loc((await params).locale), user = await requireUser(t, '/favorites'), db = await getDb()
  const { rows } = await listBuilds(db, user.id, { favoritesOf: user.id })
  return <><h1 className="mb-6">{t('Favourites')}</h1>{rows.length ? <BuildTable t={t} rows={rows} /> : <Empty title={t('No favourites yet')} action={<Link className="btn btn-main" href={t.href('/builds')}>{t('See all builds')}</Link>}>{t('Use the heart on a build to keep it here. Only you see this list.')}</Empty>}</>
}

export const dynamic = 'force-dynamic'

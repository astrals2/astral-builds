import Link from 'next/link'
import { BuildTable } from '@/components/build-table'
import { Empty } from '@/components/ui'
import { listBuilds } from '@/modules/builds'
import { getDb } from '@/server/db'
import { loc, meta, requireUser, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/my-builds', { title: t('Your builds'), index: false }) }
export default async function Page({ params }: { params: Params }) {
  const t = loc((await params).locale), user = await requireUser(t, '/my-builds'), db = await getDb()
  const { rows } = await listBuilds(db, user.id, { mine: true })
  return <><h1 className="mb-6">{t('Your builds')}</h1>{rows.length ? <BuildTable t={t} rows={rows} /> : <Empty title={t('You have no builds yet')} action={<Link className="btn btn-main" href={t.href('/games?status=available')}>{t('Choose a game')}</Link>}>{t('Pick a game, open its builder and save. Drafts are private.')}</Empty>}</>
}

export const dynamic = 'force-dynamic'

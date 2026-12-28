import Link from '@/components/link'
import { NoFade } from '@/components/no-fade'
import { BuildTable } from '@/components/build-table'
import { Empty, Pager } from '@/components/ui'
import { listBuilds } from '@/modules/builds'
import { getDb } from '@/server/db'
import { loc, meta, pageNo, requireUser, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/my-builds', { title: t('Your builds'), index: false }) }
export default async function Page({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = loc((await params).locale), user = await requireUser(t, '/my-builds'), db = await getDb()
  const r = await listBuilds(db, user.id, { mine: true, page: pageNo((await searchParams).page) })
  return <><NoFade /><h1 className="mb-6">{t('Your builds')}</h1>{r.rows.length ? <BuildTable personal t={t} rows={r.rows} /> : <Empty title={t('You have no builds yet')} action={<Link className="btn btn-main" href={t.href('/games?status=available')}>{t('Choose a game')}</Link>}>{t('Pick a game, open its builder and save. Drafts are private.')}</Empty>}<Pager t={t} page={r.page} pages={r.pages} link={(n) => t.href(`/my-builds?page=${n}`)} /></>
}

export const dynamic = 'force-dynamic'

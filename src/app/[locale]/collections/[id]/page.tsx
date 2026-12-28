import Link from '@/components/link'
import { notFound } from 'next/navigation'
import { BuildTable } from '@/components/build-table'
import { Empty, Pager } from '@/components/ui'
import { listBuilds } from '@/modules/builds'
import { getCollection } from '@/modules/community'
import { getDb } from '@/server/db'
import { loc, pageNo, type Params } from '@/server/page'
import { currentUser } from '@/server/session'
export const metadata = { robots: { index: false } }
export default async function Collection({ params, searchParams }: { params: Params<'id'>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await params, t = loc(p.locale), db = await getDb(), uid = (await currentUser())?.id ?? null, c = await getCollection(db, uid, p.id)
  if (!c) notFound()
  const r = await listBuilds(db, uid, { collection: c.id, page: pageNo((await searchParams).page) })
  return <><title>{`${c.name} | Astral Builds`}</title><h1>{c.name}</h1><p className="muted mt-1 mb-6">{t('By')} <Link className="link" href={t.href(`/creators/${c.handle}`)}>@{c.handle}</Link>, {c.isPublic ? t('Public') : t('Private')}</p>{r.rows.length ? <BuildTable t={t} rows={r.rows} /> : <Empty title={t('This collection is empty')}>{t('Open a build and choose “Collect” to add it.')}</Empty>}<Pager t={t} page={r.page} pages={r.pages} link={(n) => t.href(`/collections/${c.id}?page=${n}`)} /></>
}

export const dynamic = 'force-dynamic'

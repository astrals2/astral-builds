import Link from '@/components/link'
import { notFound } from 'next/navigation'
import { HideComment, ResolveReport, VerifyBuild } from '@/components/admin'
import { Freshness } from '@/components/ui'
import { can, listReports, overview } from '@/modules/admin'
import { getDb } from '@/server/db'
import { loc, requireUser, type Params } from '@/server/page'
export const metadata = { title: 'Moderation', robots: { index: false } }
export default async function Moderation({ params }: { params: Params }) {
  const t = loc((await params).locale), user = await requireUser(t, '/moderation')
  if (!can(user, 'moderator')) notFound()
  const db = await getDb(), [reports, o] = await Promise.all([listReports(db, user), overview(db, user)])
  return <><h1 className="mb-6">{t('Moderation')}</h1><section><h2 className="mb-3">{t('Open reports')} ({reports.length})</h2>{reports.length ? <ul className="panel divide-y">{reports.map((r) => <li key={r.id} className="flex flex-col gap-2 p-4"><p><span className="tag">{r.target_type}</span> <span className="tag">{r.reason}</span> {r.href && <Link className="link" href={t.href(r.href)}>{t('Open')}</Link>} <span className="muted text-sm">{t.date(r.at)} {r.reporter && `@${r.reporter}`}</span></p><p className="max-w-[75ch] whitespace-pre-line wrap-break-word">{r.details}</p><div className="flex flex-wrap gap-4">{r.target_type === 'comment' && <HideComment id={r.target_id} />}<ResolveReport id={r.id} /></div></li>)}</ul> : <p className="muted">{t('Nothing to review.')}</p>}</section>
    <section className="mt-10"><h2 className="mb-3">{t('Builds to review')} ({o.review.length})</h2>{o.review.length ? <ul className="panel divide-y">{o.review.map((b) => <li key={b.id} className="flex flex-wrap items-center gap-3 p-4"><span className="min-w-60 flex-1"><Link className="link" href={t.href(b.href)}>{b.title}</Link> <Freshness t={t} f={b.freshness} /><span className="muted block text-sm">{b.note}</span></span><VerifyBuild id={b.id} /></li>)}</ul> : <p className="muted">{t('Nothing to review.')}</p>}</section></>
}

export const dynamic = 'force-dynamic'

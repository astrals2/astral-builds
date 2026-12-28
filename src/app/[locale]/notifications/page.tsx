import Link from '@/components/link'
import { MarkRead } from '@/components/account'
import { listNotifications } from '@/modules/community'
import { getDb } from '@/server/db'
import { loc, meta, requireUser, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/notifications', { title: t('Notifications'), index: false }) }
export default async function Page({ params }: { params: Params }) {
  const t = loc((await params).locale), user = await requireUser(t, '/notifications'), db = await getDb()
  const rows = await listNotifications(db, user)
  return <><h1 className="mb-6">{t('Notifications')}</h1><MarkRead />{rows.length ? <ul className="max-w-3xl divide-y border-y">{rows.map((n) => <li key={n.id} className={`py-3 ${n.read ? 'muted' : 'font-semibold'}`}>{n.href ? <Link className="link" href={t.href(n.href)}>{n.message}</Link> : n.message}<span className="muted block text-sm font-normal">{t.date(n.at)}</span></li>)}</ul> : <p className="muted">{t('Nothing yet. You will hear about comments, new builds from people you follow, and data updates that affect your builds.')}</p>}</>
}

export const dynamic = 'force-dynamic'

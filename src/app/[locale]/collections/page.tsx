import Link from '@/components/link'
import { CollectionForm, DeleteCollection } from '@/components/account'
import { listCollections } from '@/modules/community'
import { getDb } from '@/server/db'
import { loc, meta, requireUser, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/collections', { title: t('Collections'), index: false }) }
export default async function Page({ params }: { params: Params }) {
  const t = loc((await params).locale), user = await requireUser(t, '/collections'), db = await getDb()
  const rows = await listCollections(db, user.id, user.handle)
  return <><h1 className="mb-6">{t('Collections')}</h1><CollectionForm />{rows.length ? <ul className="max-w-2xl divide-y border-y">{rows.map((c) => <li key={c.id} className="flex items-center gap-3 py-2.5"><span className="flex-1"><Link className="link font-semibold" href={t.href(`/collections/${c.id}`)}>{c.name}</Link> <span className="muted text-sm">{t('{n} builds', { n: c.count })}, {c.isPublic ? t('Public') : t('Private')}</span></span><DeleteCollection id={c.id} /></li>)}</ul> : <p className="muted">{t('You have no collections yet.')}</p>}</>
}

export const dynamic = 'force-dynamic'

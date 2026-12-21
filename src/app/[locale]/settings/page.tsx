import { Settings } from '@/components/account'
import { getProfile } from '@/modules/community'
import { getDb } from '@/server/db'
import { loc, meta, requireUser, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/settings', { title: t('Settings'), index: false }) }
export default async function Page({ params }: { params: Params }) {
  const t = loc((await params).locale), user = await requireUser(t, '/settings'), db = await getDb()
  const p = await getProfile(db, user.id, user.handle)
  return <><h1 className="mb-6">{t('Settings')}</h1><Settings name={p?.name ?? ''} bio={p?.bio ?? ''} /></>
}

export const dynamic = 'force-dynamic'

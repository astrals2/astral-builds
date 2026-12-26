import { GuideList } from '@/components/guide-list'
import { listGuides } from '@/modules/content'
import { getDb } from '@/server/db'
import { loc, meta, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/guides', { title: t('Guides'), description: t('Short guides whose numbers come from the same formulas as the simulator.') }) }
export default async function Guides({ params }: { params: Params }) { const t = loc((await params).locale); return <><h1>{t('Guides')}</h1><p className="muted mt-2 max-w-[70ch]">{t('Short guides whose numbers come from the same formulas as the simulator.')}</p><GuideList t={t} rows={await listGuides(await getDb())} showGame /></> }

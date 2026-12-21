import { Markdown } from '@/components/ui'
import { pages } from '@/content/pages'
import { loc, meta, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/privacy', { title: t('Privacy') }) }
export default async function Page({ params }: { params: Params }) { const t = loc((await params).locale); return <><h1 className="mb-6">{t('Privacy')}</h1><Markdown text={pages.privacy[t.locale]} /></> }

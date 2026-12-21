import { ReportForm } from '@/components/build-actions'
import { loc, meta, type Params } from '@/server/page'
export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/contact', { title: t('Contact') }) }
export default async function Contact({ params }: { params: Params }) { const t = loc((await params).locale); return <><h1>{t('Contact')}</h1><p className="muted mt-2 mb-6 max-w-[65ch]">{t('Report wrong data, suggest a source, or ask for your content to be removed. A moderator reads every message.')}</p><ReportForm type="contact" id="contact" /></> }

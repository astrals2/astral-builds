'use client'
import { useT } from '@/components/i18n'
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useT()
  return <div className="max-w-prose py-10" role="alert"><h1>{t('This page did not load')}</h1><p className="muted mt-3">{t('The problem is on our side. Try again in a moment.')}</p><button type="button" className="btn btn-main mt-5" onClick={reset}>{t('Try again')}</button></div>
}

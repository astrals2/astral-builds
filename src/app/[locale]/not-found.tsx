'use client'
import Link from '@/components/link'
import { useT } from '@/components/i18n'
export default function NotFound() {
  const t = useT()
  return <div className="max-w-prose py-10"><title>{t('Page not found')}</title><h1>{t('Page not found')}</h1><p className="muted mt-3">{t('It may have been removed, or the address has a mistake. Search with Ctrl K, or start from the game list.')}</p><Link className="btn btn-main mt-5" href={t.href('/games')}>{t('See all games')}</Link></div>
}

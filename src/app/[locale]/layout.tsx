import type { Metadata, Viewport } from 'next'
import Link from '@/components/link'
import type { ReactNode } from 'react'
import '../globals.css'
import { Header } from '@/components/header'
import { Providers } from '@/components/i18n'
import { dictFor, HTML_LANG } from '@/lib/i18n'
import { SITE_URL } from '@/lib/url'
import { loc } from '@/server/page'

export const metadata: Metadata = { metadataBase: new URL(SITE_URL), title: { default: 'Astral Builds', template: '%s | Astral Builds' } }
export const viewport: Viewport = { themeColor: '#0b0d10' }
/** Pages are built on first visit and cached for a month: catalogue data changes only with a deployment, which empties the cache anyway. The build itself never touches the database. */
export const generateStaticParams = () => []
export const revalidate = 2592000

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const t = loc((await params).locale)
  const links = [['/sources', 'Sources'], ['/methodology', 'Methodology'], ['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/contact', 'Contact']] as const
  return <html lang={HTML_LANG[t.locale]} data-theme="dark" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem('theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}` }} /></head>
    <body className="flex min-h-dvh flex-col"><Providers locale={t.locale} dict={dictFor(t.locale)}>
      <a href="#main" className="skip btn">{t('Skip to content')}</a><Header />
      <main id="main" tabIndex={-1} className="wrap flex-1 pt-7 pb-20 outline-none">{children}</main>
      <footer className="border-t bg-panel"><div className="wrap flex flex-wrap items-baseline gap-x-6 gap-y-3 py-6 text-[0.93rem]"><nav aria-label={t('About')} className="flex flex-wrap gap-x-5 gap-y-2">{links.map(([h, l]) => <Link key={h} className="link" href={t.href(h)}>{t(l)}</Link>)}</nav><p className="muted max-w-[70ch] text-sm lg:ms-auto">{t('An independent fan project. Not affiliated with any game publisher. Game names belong to their owners.')}</p></div></footer>
    </Providers></body>
  </html>
}

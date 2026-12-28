'use client'
import { Bell, GameController, SquaresFour, List, MagnifyingGlass, Moon, Sun, X } from '@phosphor-icons/react'
import Link from '@/components/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { LOCALE_NAMES, LOCALES, localePath, splitLocale } from '@/lib/i18n'
import { signOut } from '@/server/actions'
import { useMe, useT } from './i18n'
import { SearchDialog } from './search'

export function Header() {
  const t = useT(), { me } = useMe(), raw = usePathname(), [, path] = splitLocale(raw)
  const [open, setOpen] = useState(false), [search, setSearch] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true) } }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const [at, setAt] = useState(raw)
  if (at !== raw) { setAt(raw); setOpen(false); setSearch(false) }
  const theme = () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('theme', next) } catch { /* private mode: the choice lasts for this page */ }
  }
  const nav = [['/games', 'Games'], ['/builds', 'Builds'], ['/guides', 'Guides'], ['/methodology', 'Methodology']] as const
  const u = me?.user
  return <header className="deck-head border-b bg-panel">
    <div className="wrap flex min-h-16 flex-wrap items-center gap-x-5 gap-y-1 py-1.5">
      <Link href={t.href('/')} className="brand"><svg viewBox="0 0 42 36" width="42" height="36" fill="currentColor" className="text-accent" aria-hidden><path d="M0 33 21 3h9L10 33zm16 0 6-9h7l-3-6 6-9 10 24z" /><path d="M29 2h12l-4 6h-5z" /></svg>Astral Builds</Link>
      <button type="button" className="btn btn-quiet btn-sm ms-auto xl:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? <X size={20} aria-hidden /> : <List size={20} aria-hidden />}{t('Menu')}</button>
      <div id="menu" className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-2 pb-3 xl:flex xl:w-auto xl:flex-1 xl:flex-row xl:items-center xl:pb-0`}>
        <nav aria-label={t('Main')} className="flex flex-col xl:flex-row xl:gap-1">{nav.map(([href, label]) => <Link key={href} href={t.href(href)} aria-current={path.startsWith(href) ? 'page' : undefined} className="rounded-md px-2.5 py-2 font-medium no-underline hover:bg-raised">{t(label)}</Link>)}</nav>
        <button type="button" className="btn search-key justify-start font-normal xl:ms-auto xl:w-44" onClick={() => setSearch(true)}><MagnifyingGlass size={17} aria-hidden /><span className="muted flex-1 text-start">{t('Search')}</span><kbd className="muted font-sans text-xs">Ctrl K</kbd></button>
        <div className="flex flex-wrap items-center gap-1">
          <label><span className="sr-only">{t('Language')}</span><select className="field w-auto" value={t.locale} onChange={(e) => { document.cookie = `lang=${e.target.value};path=/;max-age=31536000;samesite=lax`; window.location.assign(localePath(e.target.value as never, path) + window.location.search + window.location.hash) }}>{LOCALES.map((l) => <option key={l} value={l}>{LOCALE_NAMES[l]}</option>)}</select></label>
          <button type="button" className="btn btn-quiet px-2.5" onClick={theme} aria-label={t('Switch between dark and light')}><Sun size={19} aria-hidden className="hidden [[data-theme=light]_&]:block" /><Moon size={19} aria-hidden className="[[data-theme=light]_&]:hidden" /></button>
          {u ? <>
            <Link href={t.href('/notifications')} className="btn btn-quiet px-2.5" aria-label={t('Notifications: {n} unread', { n: me!.unread })}><Bell size={19} weight={me!.unread ? 'fill' : 'regular'} aria-hidden />{me!.unread > 0 && <span className="text-sm">{me!.unread}</span>}</Link>
            <details className="relative" onKeyDown={(e) => { if (e.key === 'Escape') { e.currentTarget.open = false; e.currentTarget.querySelector('summary')?.focus() } }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false }}>
              <summary className="btn list-none">@{u.handle}</summary>
              <div className="z-40 mt-1 flex min-w-52 flex-col rounded-md border bg-panel p-1 shadow-[var(--shadow)] xl:absolute xl:end-0">
                {([[`/creators/${u.handle}`, 'Your profile'], ['/my-builds', 'Your builds'], ['/favorites', 'Favourites'], ['/collections', 'Collections'], ['/settings', 'Settings']] as const).map(([h, l]) => <Link key={h} className="rounded px-3 py-2 no-underline hover:bg-raised" href={t.href(h)}>{t(l)}</Link>)}
                {(u.role === 'moderator' || u.role === 'admin') && <Link className="rounded px-3 py-2 no-underline hover:bg-raised" href={t.href('/moderation')}>{t('Moderation')}</Link>}
                {u.role !== 'user' && <Link className="rounded px-3 py-2 no-underline hover:bg-raised" href={t.href('/admin')}>{t('Administration')}</Link>}
                <button type="button" className="rounded px-3 py-2 text-start hover:bg-raised" onClick={async () => { await signOut(); window.location.assign(t.href('/')) }}>{t('Sign out')}</button>
              </div>
            </details>
          </> : <Link href={t.href('/login')} className={`btn btn-main ${me ? '' : 'invisible'}`}>{t('Sign in')}</Link>}
        </div>
      </div>
    </div>
    <div className="mobile-dock">
      <Link href={t.href('/games')}><GameController size={22} aria-hidden />{t('Games')}</Link>
      <button type="button" onClick={() => setSearch(true)}><MagnifyingGlass size={21} aria-hidden />{t('Search')}</button>
      <Link href={t.href('/builds')}><SquaresFour size={21} aria-hidden />{t('Builds')}</Link>
    </div>
    {search && <SearchDialog onClose={() => setSearch(false)} />}
  </header>
}

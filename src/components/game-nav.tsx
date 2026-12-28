'use client'
import { useEffect, useRef } from 'react'
import Link from '@/components/link'
import { usePathname, useRouter } from 'next/navigation'
import { useT } from './i18n'

const groups = [
  ['Explore', [['', 'Overview'], ['/builds', 'Builds'], ['/guides', 'Guides']]],
  ['Create and test', [['/builder', 'Builder'], ['/simulator', 'Simulator'], ['/optimizer', 'Optimizer'], ['/compare', 'Compare']]],
  ['Reference', [['/items', 'Items'], ['/tier-list', 'Tier list'], ['/patches', 'Data updates']]],
] as const

export function GameNav({ game }: { game: string }) {
  const t = useT(), path = usePathname(), base = t.href(`/games/${game}`)
  const nav = useRef<HTMLElement>(null), router = useRouter()
  const finish = useRef<(() => void) | undefined>(undefined)
  function changeTab(event: { preventDefault(): void }, href: string) {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || href === path) return
    event.preventDefault()
    document.startViewTransition(() => new Promise<void>((resolve) => {
      finish.current = resolve
      router.push(href)
      // A delayed route must never leave the previous page frozen.
      window.setTimeout(resolve, 400)
    }))
  }
  useEffect(() => {
    finish.current?.()
    finish.current = undefined
    const active = nav.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (active && nav.current) {
      const track = nav.current
      track.scrollLeft = active.offsetLeft - (track.clientWidth - active.offsetWidth) / 2
    }
  }, [path])
  return <nav ref={nav} aria-label={t('Game sections')} className="sections scroll-x mb-6">
    {groups.map(([intent, links]) => <div key={intent} role="group" aria-label={t(intent)}>
      <span aria-hidden>{t(intent)}</span>
      <div>{links.map(([segment, label]) => {
        const href = base + segment
        const active = segment ? path.startsWith(href) : path === href || path === `/en/games/${game}`
        return <Link key={href} href={href} onNavigate={(event) => changeTab(event, href)} aria-current={active ? 'page' : undefined}>{t(label)}</Link>
      })}</div>
    </div>)}
  </nav>
}

'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useT } from './i18n'

const TABS = [['', 'Overview'], ['/builds', 'Builds'], ['/builder', 'Builder'], ['/simulator', 'Simulator'], ['/optimizer', 'Optimizer'], ['/compare', 'Compare'], ['/tier-list', 'Tier list'], ['/items', 'Items'], ['/guides', 'Guides'], ['/patches', 'Data updates']] as const
export function GameNav({ game }: { game: string }) {
  const t = useT(), path = usePathname(), base = t.href(`/games/${game}`)
  return <nav aria-label={t('Game sections')} className="mb-6 border-b"><ul className="scroll-x flex gap-1">{TABS.map(([p, label]) => { const href = base + p, on = p ? path.startsWith(href) : path === href || path === `/en/games/${game}`; return <li key={p}><Link href={href} aria-current={on ? 'page' : undefined} className="muted block border-b-2 border-transparent px-2.5 py-2 font-medium whitespace-nowrap no-underline hover:text-ink aria-[current=page]:border-accent aria-[current=page]:text-ink">{t(label)}</Link></li> })}</ul></nav>
}

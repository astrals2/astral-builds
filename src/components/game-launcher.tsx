'use client'
import { ArrowRight, CaretLeft, CaretRight, MagnifyingGlass } from '@phosphor-icons/react'
import Link from '@/components/link'
import { useRef, useState } from 'react'
import { Art } from './art'
import { useT } from './i18n'
import { Status } from './ui'
import type { GameRow } from '@/modules/items'

type Entry = Pick<GameRow, 'name' | 'slug' | 'status' | 'items' | 'builds'> & { capsule?: string }

export function GameLauncher({ games, backdrop }: { games: Entry[]; backdrop?: string }) {
  const t = useT(), [query, setQuery] = useState(''), rail = useRef<HTMLUListElement>(null)
  const matches = games.filter((g) => g.name.toLowerCase().includes(query.trim().toLowerCase()))
  function slide(direction: number) {
    const list = rail.current
    if (list) list.scrollBy({ left: direction * list.clientWidth * .86, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  return <section className="launcher">
    <div className="launch-art">
      <svg aria-hidden viewBox="0 0 520 380" fill="none" className="launch-mark">
        <g stroke="currentColor" strokeWidth="1.5">
          {[0,1,2,3,4,5,6].map((i) => <path key={i} opacity={1-i*.12} transform={`translate(${i*14} ${i*5})`} d="M48 331 234 39h76L125 331zM184 331l56-89h58l-32-50 54-86 142 225z" />)}
          <path d="M317 42h103l-37 52h-41z" fill="currentColor" />
        </g>
      </svg>
      {backdrop && <Art eager src={backdrop} />}
    </div>
    <div className="launch-copy">
      <h1>{t('Builds for the games you play')}</h1>
      <p>{t('Pick a game, equip your gear and see what changes.')}</p>
      <form action={t.href('/games')} className="launch-search">
        <MagnifyingGlass size={23} aria-hidden />
        <input type="search" name="q" aria-label={t('Find a game')} placeholder={t('Find a game')} value={query}
          onChange={(e) => { setQuery(e.target.value); rail.current?.scrollTo(0, 0) }} />
        <button className="btn btn-main" aria-label={t('Search')}><ArrowRight size={22} weight="bold" aria-hidden /></button>
      </form>
    </div>
    <div className="rail-tools">
      <h2>{t('Games with data')} <span aria-live="polite">{matches.length}</span></h2>
      <Link href={t.href('/games')} className="link">{t('Browse all games')}</Link>
      <button type="button" className="btn btn-sm" onClick={() => slide(-1)} aria-label={t('Previous games')}><CaretLeft aria-hidden /></button>
      <button type="button" className="btn btn-sm" onClick={() => slide(1)} aria-label={t('Next games')}><CaretRight aria-hidden /></button>
    </div>
    {matches.length === 0 && <p className="empty-state" role="status">{t('No game matches these filters.')}</p>}
    <ul ref={rail} className="game-rail scroll-x">{matches.map((g, i) => <li key={g.slug}>
      <Link href={t.href(`/games/${g.slug}`)}>
        <Art className="rail-art" gameName={g.name} src={g.capsule} eager={i < 6} />
        <strong>{g.name}</strong>
        {g.status !== 'available' && <Status t={t} s={g.status} />}
        <span className="muted">{t('{items} items, {builds} builds', { items:t.num(g.items), builds:g.builds })}</span>
      </Link>
    </li>)}</ul>
  </section>
}

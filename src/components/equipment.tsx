'use client'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { GameItem } from '@/core/types'
import { Art } from './art'
import type { GameData } from './game-data'
import { useT } from './i18n'

export function ItemArt({ data, item, className = 'thumbnail' }: { data: GameData; item: GameItem; className?: string }) {
  const { images } = data as GameData & { images?: Record<string, string> }
  return <Art kind={item.kind} src={images?.[item.id]} className={className} />
}

/** Top layer keeps the inspection panel inside the native dialog's focus scope
 * and outside the clipping region of inventory and comparison scrollers. */
export function Inspect({ data, item, children }: { data: GameData; item?: GameItem; children: ReactNode }) {
  const t = useT(), id = useId(), [open, setOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null), tip = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  function close() { clearTimeout(timer.current); setOpen(false) }
  useEffect(() => () => clearTimeout(timer.current), [])
  useLayoutEffect(() => {
    const host = anchor.current, box = tip.current
    if (!open || !host || !box) return
    const trigger = host.querySelector('button,a')
    trigger?.setAttribute('aria-describedby', id)
    box.showPopover?.()
    const place = () => {
      const r = host.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight
      const x = r.right + w + 12 <= innerWidth ? r.right + 5 : r.left > w + 12 ? r.left - w - 5 : r.left
      const y = x === r.left ? (r.bottom + h + 12 <= innerHeight ? r.bottom + 5 : r.top - h - 5) : r.top
      box.style.left = Math.max(8, Math.min(x, innerWidth - w - 12)) + 'px'
      box.style.top = Math.max(8, Math.min(y, innerHeight - h - 12)) + 'px'
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
    }
    place()
    window.addEventListener('keydown', key, true)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      trigger?.removeAttribute('aria-describedby')
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, id, item])
  return <div ref={anchor} className="inspect"
    onPointerEnter={(e) => { if (item && e.pointerType === 'mouse') { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(true), 280) } }}
    onPointerLeave={() => { clearTimeout(timer.current); timer.current = setTimeout(close, 180) }}
    onFocus={(e) => { if (item && e.target.matches(':focus-visible')) setOpen(true) }}
    onBlur={close} onClickCapture={close}>
    {children}
    {open && item && <div ref={tip} popover="manual" role="tooltip" id={id} className="item-tip">
      <ItemArt data={data} item={item} className="tip-art" />
      <strong>{item.name}</strong>
      <p className="muted">{[t.any(data.adapter.kinds[item.kind] ?? item.kind), item.type, item.rarity].filter(Boolean).join(' \u00b7 ')}</p>
      <dl className="clear-both divide-y">{Object.entries(item.stats).map(([k,v]) => <div className="flex justify-between gap-2 py-1" key={k}><dt>{t.any(data.adapter.statLabels[k] ?? k)}</dt><dd className="font-semibold tabular-nums">{t.num(v, 6)}</dd></div>)}</dl>
      {item.effects.map((effect,i) => <p className="mt-2" key={i}>{effect}</p>)}
      {item.description && <p className="muted mt-2">{item.description}</p>}
    </div>}
  </div>
}

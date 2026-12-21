'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { SearchHit } from '@/modules/search'
import { HIT } from './hit'
import { Dialog } from './dialog'
import { useT } from './i18n'


export function SearchDialog({ onClose }: { onClose: () => void }) {
  const t = useT(), router = useRouter(), [q, setQ] = useState(''), [hits, setHits] = useState<SearchHit[] | null>(null), [active, setActive] = useState(0), [failed, setFailed] = useState(false)
  useEffect(() => {
    if (q.trim().length < 2) return
    const c = new AbortController(), timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: c.signal }).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((h: SearchHit[]) => { setHits(h); setActive(0); setFailed(false) }, () => { if (!c.signal.aborted) setFailed(true) })
    }, 150)
    return () => { clearTimeout(timer); c.abort() }
  }, [q])
  const list = q.trim().length < 2 ? [] : (hits ?? [])
  const go = (h: string) => { onClose(); router.push(t.href(h)) }
  return <Dialog title={t('Search')} onClose={onClose} wide>
    <input className="field" autoFocus role="combobox" aria-expanded={list.length > 0} aria-controls="hits" aria-activedescendant={list[active] ? `hit-${active}` : undefined} aria-label={t('Search games, builds, items and guides')} placeholder={t('Search games, builds, items and guides')} value={q} onChange={(e) => setQ(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (list.length ? (a + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length : 0)) }
        if (e.key === 'Enter' && q.trim()) { e.preventDefault(); go(list[active]?.href ?? `/search?q=${encodeURIComponent(q)}`) }
      }} />
    <ul id="hits" role="listbox" aria-label={t('Results')} className="mt-3">{list.map((h, i) => <li key={h.href} id={`hit-${i}`} role="option" aria-selected={i === active} className="flex cursor-pointer items-baseline gap-3 rounded-md px-3 py-2 aria-selected:bg-raised" onMouseMove={() => setActive(i)} onClick={() => go(h.href)}><span className="min-w-0 flex-1 truncate font-medium">{h.title}</span><span className="muted truncate text-sm">{h.detail}</span><span className="tag">{t(HIT[h.type])}</span></li>)}</ul>
    <p role="status" className="muted mt-2 text-sm">{failed ? t('Search is not responding. Try again.') : q.trim().length < 2 ? t('Type at least two letters. Small typos are fine.') : hits && !list.length ? t('Nothing found for “{q}”.', { q }) : ''}</p>
  </Dialog>
}

'use client'
import { useEffect, useMemo, useState } from 'react'
import { indexItems, type ItemIndex } from '@/core/engine'
import type { GameAdapter, GameItem } from '@/core/types'
import { getAdapter } from '@/games/registry'

export interface GameData { adapter: GameAdapter; items: GameItem[]; index: ItemIndex; aux: Record<string, unknown>; images: Record<string, string> }
/** `version` is part of the address, so the browser can cache the file for good. */
export function useGameData(game: string, version: number): { data: GameData | null; failed: boolean; retry: () => void } {
  const [raw, setRaw] = useState<{ items: GameItem[]; aux: Record<string, unknown>; images: Record<string, string> } | null>(null), [failed, setFailed] = useState(false), [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    fetch(`/api/games/${game}/data?v=${version}&a=3`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d) => { if (live) setRaw(d) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [game, version, n])
  const adapter = getAdapter(game)
  const data = useMemo(() => (raw && adapter ? { adapter, items: raw.items, index: indexItems(raw.items), aux: raw.aux, images: raw.images ?? {} } : null), [raw, adapter])
  return { data, failed, retry: () => { setFailed(false); setN(n + 1) } }
}
/** Counts one use. Honours Do Not Track and Global Privacy Control. */
export function track(event: string, subject = '') {
  if (process.env.NEXT_PUBLIC_ANALYTICS === 'off') return
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return
  void fetch('/api/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event, subject }), keepalive: true }).catch(() => undefined)
}

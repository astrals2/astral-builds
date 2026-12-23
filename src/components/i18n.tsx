'use client'
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { makeT, type Dict, type Locale, type T } from '@/lib/i18n'

export interface Me { user: { id: string; handle: string; displayName: string; role: 'user' | 'contributor' | 'moderator' | 'admin' } | null; unread: number }
const TContext = createContext<T | null>(null)
const MeContext = createContext<{ me: Me | null; refresh: () => void }>({ me: null, refresh: () => undefined })

export function Providers({ locale, dict, children }: { locale: Locale; dict: Dict; children: ReactNode }) {
  const t = useMemo(() => makeT(locale, (s) => (Object.hasOwn(dict, s) ? dict[s]! : s)), [locale, dict])
  const [me, setMe] = useState<Me | null>(null)
  // One failed request must not look like signing out: it tries again, and keeps what it knew.
  const refresh = useCallback(() => {
    const ask = () => fetch('/api/me').then((r) => (r.ok ? (r.json() as Promise<Me>) : Promise.reject(r.status)))
    ask().catch(() => new Promise<void>((done) => setTimeout(done, 1500)).then(ask)).then(setMe, () => setMe((known) => known ?? { user: null, unread: 0 }))
  }, [])
  useEffect(refresh, [refresh])
  return <TContext value={t}><MeContext value={useMemo(() => ({ me, refresh }), [me, refresh])}>{children}</MeContext></TContext>
}
export const useT = () => { const t = use(TContext); if (!t) throw new Error('Providers missing'); return t }
/** null while loading, so signed-out controls do not flash. */
export const useMe = () => use(MeContext)

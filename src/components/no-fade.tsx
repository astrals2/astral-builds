'use client'
import { useEffect } from 'react'

/**
 * For pages that lead to a draft. Its address answers 404 with an empty shell, which takes no part in the fade
 * between pages, and browsers report that as an error. So this page leaves without the fade.
 */
export function NoFade() {
  useEffect(() => {
    const skip = (e: Event) => (e as Event & { viewTransition?: { skipTransition(): void } | null }).viewTransition?.skipTransition()
    addEventListener('pageswap', skip)
    return () => removeEventListener('pageswap', skip)
  }, [])
  return null
}

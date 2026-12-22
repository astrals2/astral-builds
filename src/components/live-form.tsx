'use client'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, type ReactNode } from 'react'

/** A GET form whose results follow each letter and choice. Without scripts it still submits as usual. */
export function LiveForm({ children, className }: { children: ReactNode; className?: string }) {
  const router = useRouter(), path = usePathname(), timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return <form className={className} onSubmit={() => clearTimeout(timer.current)} onInput={(e) => {
    const form = e.currentTarget
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const query = new URLSearchParams([...new FormData(form)].filter((x): x is [string, string] => typeof x[1] === 'string' && x[1] !== ''))
      router.replace(`${path}?${query}`, { scroll: false })
    }, 200)
  }}>{children}</form>
}

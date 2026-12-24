'use client'
import { usePathname } from 'next/navigation'
import { splitLocale } from '@/lib/i18n'
import { OwnDraft } from './own-draft'

/** Answers 404, yet the author of a draft still gets a way back to it. */
export default function MissingBuild() {
  const [, , game, , slug] = splitLocale(usePathname())[1].split('/')
  return <OwnDraft game={game ?? ''} slug={decodeURIComponent(slug ?? '')} />
}

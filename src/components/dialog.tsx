'use client'
import { X } from '@phosphor-icons/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useT } from './i18n'

/** Native modal: focus trap, Escape and top layer come from the browser. */
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), t = useT()
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal() }, [])
  return <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }} aria-label={title}
    className={`max-h-[88dvh] w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-lg border bg-panel shadow-[var(--shadow)] open:flex ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
    <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5"><h2 className="text-lg">{title}</h2><button type="button" className="btn btn-quiet btn-sm" onClick={() => ref.current?.close()} aria-label={t('Close')}><X size={18} aria-hidden /></button></div>
    <div className="flex min-h-0 flex-col overflow-y-auto p-4">{children}</div>
  </dialog>
}

'use client'
import Link from '@/components/link'
import { useEffect, useRef, useState, useTransition } from 'react'
import * as api from '@/server/actions'
import { ReportButton } from './build-actions'
import { useMe, useT } from './i18n'

interface Row { id: string; body: string; handle: string; name: string; at: string | Date; hidden: boolean }
export function Comments({ id }: { id: string }) {
  const t = useT(), { me } = useMe(), [rows, setRows] = useState<Row[] | null>(null), [error, setError] = useState(''), [busy, go] = useTransition(), form = useRef<HTMLFormElement>(null), u = me?.user
  useEffect(() => { fetch(`/api/comments?build=${id}`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(setRows, () => setError(t('Comments did not load.'))) }, [id, t])
  return <section><h2 className="mb-3">{t('Comments')}</h2>
    {u ? <form ref={form} className="mb-5 max-w-2xl" onSubmit={(e) => { e.preventDefault(); const body = String(new FormData(e.currentTarget).get('body')); go(async () => { const r = await api.addComment(id, body); if (r.ok) { setRows(r.data); setError(''); form.current?.reset() } else setError(t.any(r.error)) }) }}><label className="label" htmlFor="body">{t('Add a comment')}</label><textarea id="body" name="body" required maxLength={2000} className="field min-h-20" /><button className="btn mt-2" disabled={busy}>{t('Post comment')}</button></form> : me && <p className="mb-4"><Link className="link" href={t.href('/login')}>{t('Sign in')}</Link> {t('to comment.')}</p>}
    <p role="alert" className="text-bad">{error}</p>
    {rows?.length === 0 && <p className="muted">{t('No comments yet.')}</p>}
    <ul className="max-w-2xl divide-y">{rows?.map((c) => <li key={c.id} className="py-3"><div className="flex flex-wrap items-center gap-2 text-sm"><Link className="link font-semibold" href={t.href(`/creators/${c.handle}`)}>{c.name}</Link><span className="muted">{t.date(c.at)}</span>{c.hidden && <span className="tag">{t('Hidden')}</span>}<span className="ms-auto flex">{u?.handle === c.handle ? <button type="button" className="btn btn-quiet btn-sm" disabled={busy} onClick={() => go(async () => { const r = await api.deleteComment(c.id, id); if (r.ok) setRows(r.data) })}>{t('Delete')}</button> : <ReportButton type="comment" id={c.id} />}</span></div><p className="mt-1 whitespace-pre-line wrap-break-word">{c.body}</p></li>)}</ul>
  </section>
}

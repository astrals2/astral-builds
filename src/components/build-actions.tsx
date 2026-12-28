'use client'
import { Copy, Flag, FolderPlus, Heart, PencilSimple, SealCheck, Star, Trash } from '@phosphor-icons/react'
import Link from '@/components/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import * as api from '@/server/actions'
import { Dialog } from './dialog'
import { track } from './game-data'
import { useMe, useT } from './i18n'
import { ShareLink } from './workbench'

const NOTHING: State = { favorite: false, score: null, collections: [] }
interface State { favorite: boolean; score: number | null; collections: { id: string; name: string; has: boolean }[]; unlisted?: boolean }
export function BuildActions({ id, game, slug, title, authorId, revisions }: { id: string; game: string; slug: string; title: string; authorId: string | null; revisions: { revision: number; note: string; at: string }[] }) {
  const t = useT(), { me } = useMe(), router = useRouter(), [s, setS] = useState<State | null>(null), [open, setOpen] = useState<'' | 'collect' | 'delete' | 'hide' | 'history'>(''), [msg, setMsg] = useState(''), [busy, go] = useTransition()
  // Until we know who is here and what they saved, these buttons would act on a guess.
  const u = me?.user, ready = !!me && (!u || !!s), own = !!u && u.id === authorId, staff = u?.role === 'moderator' || u?.role === 'admin'
  useEffect(() => { track('build_view', `${game}/${slug}`) }, [game, slug])
  useEffect(() => { if (u) fetch(`/api/builds/${id}/me`).then((r) => (r.ok ? r.json() : null)).then((d: State | null) => setS(d ?? NOTHING), () => setS(NOTHING)) }, [u, id])
  const login = `${t.href('/login')}?next=${encodeURIComponent(t.href(`/games/${game}/builds/${slug}`))}`
  const act = <T,>(p: () => Promise<api.Result<T>>, done: (d: T) => void) => go(async () => { if (me && !u) { router.push(login); return } const r = await p(); if (r.ok) { setMsg(''); done(r.data) } else setMsg(t.any(r.error)) })
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-2">
      <Link className="btn btn-main" href={own ? t.href(`/games/${game}/builder?edit=${slug}`) : t.href(`/games/${game}/simulator?from=${slug}`)}>{own ? <><PencilSimple size={17} aria-hidden />{t('Edit')}</> : t('Open in the simulator')}</Link>
      <button type="button" className="btn" disabled={busy || !ready} aria-pressed={!!s?.favorite} onClick={() => act(() => api.toggleFavorite(id), (d) => setS((x) => ({ collections: [], score: null, ...x, favorite: d })))}><Heart size={17} weight={s?.favorite ? 'fill' : 'regular'} aria-hidden />{t('Favourite')}</button>
      <button type="button" className="btn" disabled={busy || !ready} onClick={() => act(() => api.forkBuild(game, slug), (d) => router.push(t.href(`/games/${game}/builder?edit=${d.slug}`)))}><Copy size={17} aria-hidden />{t('Copy and edit')}</button>
      <button type="button" className="btn" disabled={!ready} onClick={() => (u ? setOpen('collect') : router.push(login))}><FolderPlus size={17} aria-hidden />{t('Collect')}</button>
      <ShareLink path={() => t.href(`/games/${game}/builds/${slug}`)} />
      {revisions.length > 0 && <button type="button" className="btn" onClick={() => setOpen('history')}>{t('History')}</button>}
      {own && <button type="button" className="btn" onClick={() => setOpen('delete')}><Trash size={17} aria-hidden />{t('Delete')}</button>}
      {staff && <><button type="button" className="btn" disabled={busy} onClick={() => act(() => api.verifyBuild(id), () => router.refresh())}><SealCheck size={17} aria-hidden />{t('Verify')}</button><button type="button" className="btn" onClick={() => setOpen('hide')}>{t('Hide')}</button></>}
      <ReportButton type="build" id={id} />
    </div>
    {!own && <fieldset className="flex items-center gap-1" disabled={busy || !ready}><legend className="float-start me-2 text-sm font-semibold">{t('Your rating')}</legend>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="p-1" aria-pressed={s?.score === n} aria-label={t('{n} of 5', { n })} onClick={() => act(() => api.rateBuild(id, n), () => { setS((x) => ({ favorite: false, collections: [], ...x, score: n })); router.refresh() })}><Star size={21} weight={(s?.score ?? 0) >= n ? 'fill' : 'regular'} className={(s?.score ?? 0) >= n ? 'text-accent' : 'muted'} aria-hidden /></button>)}</fieldset>}
    <p role="alert" className="text-bad">{msg}</p>
    {open === 'collect' && <Dialog title={t('Add to a collection')} onClose={() => setOpen('')}>{s?.collections.length ? <ul className="divide-y">{s.collections.map((c) => <li key={c.id}><label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-4" checked={c.has} onChange={() => act(() => api.toggleInCollection(c.id, id), (d) => setS({ ...s, collections: s.collections.map((x) => (x.id === c.id ? { ...x, has: d } : x)) }))} />{c.name}</label></li>)}</ul> : <p>{t('You have no collections yet.')}</p>}<Link className="btn mt-4 self-start" href={t.href('/collections')}>{t('Manage collections')}</Link></Dialog>}
    {open === 'history' && <Dialog title={t('History')} onClose={() => setOpen('')}><ul className="divide-y">{revisions.map((r, i) => <li key={r.revision} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1"><strong>{t('Version {n}', { n: r.revision })}</strong> <span className="muted text-sm">{t.date(r.at)}</span><span className="muted block text-sm">{r.note}</span></span>{own && i > 0 && <button type="button" className="btn btn-sm" disabled={busy} onClick={() => act(() => api.restoreRevision(id, r.revision), () => { setOpen(''); router.refresh() })}>{t('Restore')}</button>}</li>)}</ul></Dialog>}
    {open === 'delete' && <Dialog title={t('Delete this build?')} onClose={() => setOpen('')}><p>{t('“{title}” and its comments and ratings will be deleted. This cannot be undone.', { title })}</p><button type="button" className="btn btn-main mt-4 self-start" disabled={busy} onClick={() => act(() => api.deleteBuild(id), () => router.push(t.href('/my-builds')))}>{t('Delete build')}</button></Dialog>}
    {open === 'hide' && <Dialog title={t('Hide this build?')} onClose={() => setOpen('')}><form onSubmit={(e) => { e.preventDefault(); const why = String(new FormData(e.currentTarget).get('why')); act(() => api.hideBuild(id, why), () => router.push(t.href('/moderation'))) }}><label className="label" htmlFor="why">{t('Reason, sent to the author')}</label><textarea id="why" name="why" required maxLength={300} className="field min-h-20" /><button className="btn btn-main mt-3" disabled={busy}>{t('Hide build')}</button></form></Dialog>}
  </div>
}
export function ReportButton({ type, id }: { type: 'build' | 'item' | 'comment'; id: string }) {
  const t = useT(), [open, setOpen] = useState(false)
  return <><button type="button" className="btn btn-quiet btn-sm" onClick={() => setOpen(true)}><Flag size={16} aria-hidden />{t('Report')}</button>{open && <Dialog title={t('Report a problem')} onClose={() => setOpen(false)}><ReportForm type={type} id={id} /></Dialog>}</>
}
export function ReportForm({ type, id }: { type: 'build' | 'item' | 'comment' | 'contact'; id: string }) {
  const t = useT(), [state, setState] = useState(''), [sent, setSent] = useState(false), [busy, go] = useTransition()
  if (sent) return <p role="status" className="font-semibold">{t('Sent. A moderator will read it.')}</p>
  return <form className="flex max-w-xl flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); go(async () => { const r = await api.sendReport({ type, id, reason: String(f.get('reason')) as 'other', details: String(f.get('details')) }); if (r.ok) setSent(true); else setState(t.any(r.error)) }) }}>
    <div><label className="label" htmlFor="reason">{t('Reason')}</label><select id="reason" name="reason" className="field"><option value="incorrect">{t('Wrong information')}</option><option value="outdated">{t('Outdated')}</option><option value="abuse">{t('Abuse')}</option><option value="spam">{t('Spam')}</option><option value="other">{t('Something else')}</option></select></div>
    <div><label className="label" htmlFor="details">{t('Details')}</label><textarea id="details" name="details" className="field min-h-28" required minLength={5} maxLength={2000} />{type === 'contact' && <p className="muted mt-1 text-sm">{t('If you want an answer, sign in first or include how to reach you.')}</p>}</div>
    <p role="alert" className="text-bad">{state}</p><button className="btn btn-main self-start" disabled={busy}>{t('Send')}</button>
  </form>
}
export function DeleteDraft({ id, title }: { id: string; title: string }) {
  const t = useT(), router = useRouter(), [open, setOpen] = useState(false), [msg, setMsg] = useState(''), [busy, go] = useTransition()
  return <><button type="button" className="btn" onClick={() => setOpen(true)}><Trash size={17} aria-hidden />{t('Delete')}</button>
    {open && <Dialog title={t('Delete this build?')} onClose={() => setOpen(false)}><p>{t('“{title}” and its comments and ratings will be deleted. This cannot be undone.', { title })}</p><p role="alert" className="text-bad">{msg}</p><button type="button" className="btn btn-main mt-4 self-start" disabled={busy} onClick={() => go(async () => { const r = await api.deleteBuild(id); if (r.ok) router.push(t.href('/my-builds')); else setMsg(t.any(r.error)) })}>{t('Delete build')}</button></Dialog>}</>
}
export function FollowButton({ handle }: { handle: string }) {
  const t = useT(), { me } = useMe(), router = useRouter(), [on, setOn] = useState<boolean | null>(null), [busy, go] = useTransition(), u = me?.user
  useEffect(() => { if (u) fetch(`/api/me?following=${handle}`).then((r) => r.json()).then((d: { following?: boolean }) => setOn(!!d.following), () => undefined) }, [u, handle])
  if (!me || u?.handle === handle) return null
  return <button type="button" className="btn" aria-pressed={!!on} disabled={busy} onClick={() => (u ? go(async () => { const r = await api.toggleFollow(handle); if (r.ok) setOn(r.data) }) : router.push(t.href('/login')))}>{on ? t('Following') : t('Follow')}</button>
}

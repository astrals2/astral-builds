'use client'
import Link from '@/components/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { safeNext } from '@/lib/url'
import * as api from '@/server/actions'
import { useMe, useT } from './i18n'

const val = (f: FormData, k: string) => String(f.get(k) ?? '')
export function AuthForm({ mode, next }: { mode: 'login' | 'register'; next: string }) {
  const t = useT(), [error, setError] = useState(''), [busy, go] = useTransition()
  return <form className="auth-form flex max-w-sm flex-col gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); go(async () => {
    const r = mode === 'login' ? await api.signIn(val(f, 'email'), val(f, 'password')) : await api.signUp({ email: val(f, 'email'), password: val(f, 'password'), handle: val(f, 'handle'), displayName: val(f, 'handle') })
    if (!r.ok) { setError(t.any(r.error)); return }
    const to = next ? safeNext(next) : t.href('/my-builds'), pending = to.endsWith('/builder') ? sessionStorage.getItem('pending-build') : null
    sessionStorage.removeItem('pending-build'); window.location.assign(to + (pending ?? ''))
  }) }}>
    <div><label className="label" htmlFor="email">{t('Email')}</label><input id="email" name="email" type="email" autoComplete="email" required className="field" /></div>
    {mode === 'register' && <div><label className="label" htmlFor="handle">{t('Username')}</label><input id="handle" name="handle" autoComplete="username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" className="field" aria-describedby="handle-help" /><p id="handle-help" className="muted mt-1 text-sm">{t('Public. Letters, numbers and underscores.')}</p></div>}
    <div><label className="label" htmlFor="password">{t('Password')}</label><input id="password" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'login' ? undefined : 12} maxLength={200} className="field" />{mode === 'register' && <p className="muted mt-1 text-sm">{t('Use at least 12 characters.')}</p>}</div>
    {mode === 'register' && <p className="muted text-sm">{t('By creating an account you accept the')} <Link className="link" href={t.href('/terms')}>{t('Terms')}</Link>. <Link className="link" href={t.href('/privacy')}>{t('Privacy')}</Link></p>}
    <p role="alert" className="text-bad">{error}</p><button className="btn btn-main" disabled={busy}>{mode === 'login' ? t('Sign in') : t('Create account')}</button>
    <p>{mode === 'login' ? <Link className="link" href={`${t.href('/register')}?next=${encodeURIComponent(next)}`}>{t('Create an account')}</Link> : <Link className="link" href={`${t.href('/login')}?next=${encodeURIComponent(next)}`}>{t('I already have an account')}</Link>}</p>
  </form>
}
export function Settings({ name, bio }: { name: string; bio: string }) {
  const t = useT(), [msg, setMsg] = useState<{ at: string; ok: boolean; text: string } | null>(null), [busy, go] = useTransition(), { refresh } = useMe()
  const submit = (at: string, fn: (f: FormData) => Promise<api.Result>, after?: () => void) => (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); go(async () => { const r = await fn(f); setMsg({ at, ok: r.ok, text: r.ok ? t('Saved.') : t.any(r.error) }); if (r.ok) { refresh(); after?.() } }) }
  const status = (at: string) => <p role="status" className={msg?.ok ? 'text-good' : 'text-bad'}>{msg?.at === at ? msg.text : ''}</p>
  return <div className="flex max-w-xl flex-col gap-10">
    <form className="flex flex-col gap-3" onSubmit={submit('profile', (f) => api.updateProfile(val(f, 'name'), val(f, 'bio')))}><h2>{t('Public profile')}</h2><div><label className="label" htmlFor="name">{t('Name')}</label><input id="name" name="name" className="field" required maxLength={40} defaultValue={name} /></div><div><label className="label" htmlFor="bio">{t('About you')}</label><textarea id="bio" name="bio" className="field min-h-24" maxLength={500} defaultValue={bio} /></div>{status('profile')}<button className="btn btn-main self-start" disabled={busy}>{t('Save profile')}</button></form>
    <form className="flex flex-col gap-3" onSubmit={submit('password', (f) => api.changePassword(val(f, 'current'), val(f, 'new')))}><h2>{t('Password')}</h2><p className="muted">{t('Changing it signs you out everywhere else.')}</p><div><label className="label" htmlFor="current">{t('Current password')}</label><input id="current" name="current" type="password" autoComplete="current-password" required className="field" /></div><div><label className="label" htmlFor="new">{t('New password')}</label><input id="new" name="new" type="password" autoComplete="new-password" minLength={12} maxLength={200} required className="field" /></div>{status('password')}<button className="btn self-start" disabled={busy}>{t('Change password')}</button></form>
    <section><h2>{t('Your data')}</h2><p className="muted my-2">{t('Download everything linked to your account as a JSON file.')}</p><a className="btn" href="/api/me?export=1" download>{t('Download my data')}</a></section>
    <form className="flex flex-col gap-3" onSubmit={submit('delete', (f) => api.deleteAccount(val(f, 'confirm')), () => window.location.assign(t.href('/')))}><h2>{t('Delete account')}</h2><p className="muted">{t('Your builds, comments, ratings and collections are deleted too. This cannot be undone.')}</p><div><label className="label" htmlFor="confirm">{t('Type your password to confirm')}</label><input id="confirm" name="confirm" type="password" autoComplete="current-password" required className="field" /></div>{status('delete')}<button className="btn self-start border-bad! text-bad!" disabled={busy}>{t('Delete my account')}</button></form>
  </div>
}
export function CollectionForm() {
  const t = useT(), router = useRouter(), [error, setError] = useState(''), [busy, go] = useTransition(), ref = useRef<HTMLFormElement>(null)
  return <form ref={ref} className="panel mb-6 flex max-w-2xl flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); go(async () => { const r = await api.createCollection(val(f, 'name'), f.get('public') === 'on'); if (r.ok) { ref.current?.reset(); setError(''); router.refresh() } else setError(t.any(r.error)) }) }}><div className="min-w-48 flex-1"><label className="label" htmlFor="cname">{t('New collection')}</label><input id="cname" name="name" required maxLength={60} className="field" /></div><label className="flex min-h-10 items-center gap-2"><input type="checkbox" name="public" className="size-4" />{t('Public')}</label><button className="btn btn-main" disabled={busy}>{t('Create')}</button><p role="alert" className="w-full text-bad empty:hidden">{error}</p></form>
}
export function DeleteCollection({ id }: { id: string }) {
  const t = useT(), router = useRouter(), [sure, setSure] = useState(false), [busy, go] = useTransition()
  return <button type="button" className="btn btn-sm" disabled={busy} onBlur={() => setSure(false)} onClick={() => (sure ? go(async () => { await api.deleteCollection(id); router.refresh() }) : setSure(true))}>{sure ? t('Confirm delete') : t('Delete')}</button>
}
export function MarkRead() {
  const { refresh } = useMe()
  useEffect(() => { void api.markAllRead().then(refresh) }, [refresh])
  return null
}

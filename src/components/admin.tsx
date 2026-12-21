'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type ReactNode } from 'react'
import * as api from '@/server/actions'
import { useT } from './i18n'

const val = (f: FormData, k: string) => String(f.get(k) ?? '')
/** Any admin form: runs an action, shows what happened, reloads the page data. */
function Act({ children, run, label, className = '' }: { children?: ReactNode; run: (f: FormData) => Promise<api.Result>; label: string; className?: string }) {
  const t = useT(), router = useRouter(), [msg, setMsg] = useState(''), [ok, setOk] = useState(true), [busy, go] = useTransition()
  return <form className={`flex flex-wrap items-end gap-2 ${className}`} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); go(async () => { const r = await run(f).catch((): api.Result => ({ ok: false, error: 'Something went wrong. Try again.' })); setOk(r.ok); setMsg(r.ok ? t('Done.') : t.any(r.error)); if (r.ok) router.refresh() }) }}>{children}<button className="btn btn-sm" disabled={busy}>{busy ? '…' : label}</button><span role="status" className={`text-sm ${ok ? 'text-good' : 'text-bad'}`}>{msg}</span></form>
}
export function ResolveReport({ id }: { id: string }) {
  const t = useT()
  return <Act label={t('Close report')} run={(f) => api.resolveReport(id, val(f, 's') as 'resolved', val(f, 'note'))}><select name="s" className="field w-auto" aria-label={t('Outcome')}><option value="resolved">{t('Resolved')}</option><option value="dismissed">{t('Dismissed')}</option></select><input name="note" className="field w-56" placeholder={t('Note for the reporter')} aria-label={t('Note for the reporter')} maxLength={300} /></Act>
}
export const HideComment = ({ id }: { id: string }) => { const t = useT(); return <Act label={t('Hide comment')} run={() => api.hideComment(id)} /> }
export const VerifyBuild = ({ id }: { id: string }) => { const t = useT(); return <Act label={t('Mark as current')} run={() => api.verifyBuild(id)} /> }
export function UserRow({ handle, role, suspended }: { handle: string; role: string; suspended: boolean }) {
  const t = useT()
  return <div className="flex flex-wrap gap-3"><Act label={t('Set role')} run={(f) => api.setRole(handle, val(f, 'role') as 'user')}><select name="role" className="field w-auto" defaultValue={role} aria-label={t('Role')}>{['user', 'contributor', 'moderator', 'admin'].map((r) => <option key={r}>{r}</option>)}</select></Act><Act label={suspended ? t('Restore') : t('Suspend')} run={() => api.setSuspended(handle, !suspended)} /></div>
}
export function GameStatusForm({ games }: { games: { slug: string; name: string }[] }) {
  const t = useT()
  return <Act label={t('Save status')} run={(f) => api.setGameStatus(val(f, 'slug'), val(f, 'status') as 'legacy', val(f, 'note'))}><select name="slug" className="field w-64" aria-label={t('Game')}>{games.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}</select><select name="status" className="field w-auto" aria-label={t('Status')}><option value="available">{t('Available')}</option><option value="in_development">{t('In development')}</option><option value="awaiting_data">{t('Awaiting data')}</option><option value="legacy">{t('Legacy')}</option></select><input name="note" className="field w-72" maxLength={300} placeholder={t('Reason shown to visitors')} aria-label={t('Reason shown to visitors')} /></Act>
}
export function AddGame({ sections }: { sections: string[] }) {
  const t = useT()
  return <Act label={t('Add game')} run={(f) => api.addGame({ slug: val(f, 'slug'), name: val(f, 'name'), section: val(f, 'section') })}><input name="name" required className="field w-56" placeholder={t('Name')} aria-label={t('Name')} /><input name="slug" required className="field w-48" placeholder={t('Address')} aria-label={t('Address')} /><select name="section" className="field w-auto" aria-label={t('Section')}>{sections.map((s) => <option key={s}>{s}</option>)}</select></Act>
}
export function ImportData() {
  const t = useT()
  return <Act label={t('Import')} run={async (f) => { const file = f.get('file'); return file instanceof File ? api.importDataset(await file.text()) : { ok: false, error: 'Choose a file.' } }}><input type="file" name="file" accept="application/json,.json" required className="field w-80" aria-label={t('Dataset file')} /></Act>
}
export function GuideForm({ games, canPublish }: { games: { slug: string; name: string }[]; canPublish: boolean }) {
  const t = useT()
  return <Act label={t('Save guide')} className="max-w-3xl" run={(f) => api.saveGuide({ game: val(f, 'game'), slug: val(f, 'slug'), title: val(f, 'title'), summary: val(f, 'summary'), stage: val(f, 'stage') as 'early', body: val(f, 'body'), published: f.get('published') === 'on' })}>
    <select name="game" className="field w-56" aria-label={t('Game')}>{games.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}</select><select name="stage" className="field w-auto" aria-label={t('Stage')}><option value="fundamentals">{t('Fundamentals')}</option><option value="early">{t('Early game')}</option><option value="mid">{t('Mid game')}</option><option value="endgame">{t('Endgame')}</option></select><input name="slug" required className="field w-56" placeholder={t('Address')} aria-label={t('Address')} />
    <input name="title" required className="field" placeholder={t('Title')} aria-label={t('Title')} /><input name="summary" required className="field" placeholder={t('Summary')} aria-label={t('Summary')} /><textarea name="body" required minLength={20} className="field min-h-40" placeholder={t('Text')} aria-label={t('Text')} />{canPublish && <label className="flex items-center gap-2"><input type="checkbox" name="published" className="size-4" />{t('Publish')}</label>}</Act>
}

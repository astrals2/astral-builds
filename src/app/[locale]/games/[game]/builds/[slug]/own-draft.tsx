'use client'
import Link from '@/components/link'
import { useEffect, useState } from 'react'
import { DeleteDraft } from '@/components/build-actions'
import { useMe, useT } from '@/components/i18n'

/** Shown when no public build exists here. The author still gets a way back to a draft. */
export function OwnDraft({ game, slug }: { game: string; slug: string }) {
  const t = useT(), { me } = useMe(), [mine, setMine] = useState<{ id: string; title: string; visibility: string; note: string } | null | undefined>(undefined)
  useEffect(() => { if (me?.user) fetch(`/api/builds/draft?game=${game}&slug=${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : null)).then(setMine, () => setMine(null)) }, [me, game, slug])
  if (!me || (me.user && mine === undefined)) return <p role="status" className="muted">{t('Loading…')}</p>
  if (!mine) return <div className="max-w-prose"><h1>{t('This build is not public')}</h1><p className="muted mt-2">{t('It may be a draft, or it may have been removed. If it is yours, sign in to open it.')}</p><Link className="btn mt-4" href={t.href(`/games/${game}/builds`)}>{t('See all builds')}</Link></div>
  return <div className="max-w-prose"><h1>{mine.title}</h1><p className="muted mt-2">{mine.visibility === 'hidden' ? t('A moderator hid this build. Only you can see it.') : t('This is a draft. Only you can see it.')}</p>{mine.note && <p className="mt-2">{mine.note}</p>}<div className="mt-4 flex flex-wrap gap-2">{mine.visibility !== 'hidden' && <Link className="btn btn-main" href={t.href(`/games/${game}/builder?edit=${slug}`)}>{t('Continue editing')}</Link>}<DeleteDraft id={mine.id} title={mine.title} /></div></div>
}

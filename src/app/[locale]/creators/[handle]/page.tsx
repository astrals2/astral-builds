import Link from '@/components/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { FollowButton } from '@/components/build-actions'
import { BuildTable } from '@/components/build-table'
import { Empty } from '@/components/ui'
import { listBuilds } from '@/modules/builds'
import { getProfile, listCollections } from '@/modules/community'
import { getDb } from '@/server/db'
import { loc, meta, type Params } from '@/server/page'
type P = { params: Params<'handle'> }
const load = cache(async (h: string) => getProfile(await getDb(), null, h))
export async function generateMetadata({ params }: P) { const p = await params, t = loc(p.locale), u = await load(p.handle); return u ? meta(t, `/creators/${u.handle}`, { title: `${u.name} (@${u.handle})`, description: t('Builds by @{handle}', { handle: u.handle }), index: u.builds > 0 }) : {} }
export default async function Creator({ params }: P) {
  const p = await params, t = loc(p.locale), u = await load(p.handle)
  if (!u) notFound()
  const db = await getDb(), [b, cols] = await Promise.all([listBuilds(db, null, { author: u.handle }), listCollections(db, null, u.handle)])
  return <><div className="flex flex-wrap items-start justify-between gap-4"><div><h1>{u.name}</h1><p className="muted">@{u.handle}, {t('member since {date}', { date: t.date(u.since) })}</p></div><FollowButton handle={u.handle} /></div>{u.bio && <p className="mt-4 max-w-[65ch] whitespace-pre-line">{u.bio}</p>}
    <p className="mt-4 tabular-nums">{t('{builds} builds, {followers} followers, reputation {rep}', { builds: u.builds, followers: u.followers, rep: u.reputation })}</p><p className="muted text-sm">{t('Reputation is the number of different people who rated this creator’s builds 4 or 5.')}</p>
    <h2 className="mt-10 mb-3">{t('Builds')}</h2>{b.rows.length ? <><BuildTable t={t} rows={b.rows} />{b.pages > 1 && <Link className="btn mt-4" href={t.href(`/builds?author=${u.handle}`)}>{t('See all builds')}</Link>}</> : <Empty title={t('No published builds yet')} />}{cols.length > 0 && <><h2 className="mt-10 mb-3">{t('Collections')}</h2><ul className="flex flex-col gap-2">{cols.map((c) => <li key={c.id}><Link className="link" href={t.href(`/collections/${c.id}`)}>{c.name}</Link> <span className="muted">({c.count})</span></li>)}</ul></>}</>
}

export const generateStaticParams = () => []

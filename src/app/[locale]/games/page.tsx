import Link from 'next/link'
import { Status, STATUS } from '@/components/ui'
import type { GameStatus } from '@/core/types'
import { listGames } from '@/modules/items'
import { pub } from '@/server/db'
import { loc, meta, one, type Params, type Search } from '@/server/page'

export async function generateMetadata({ params }: { params: Params }) { const t = loc((await params).locale); return meta(t, '/games', { title: t('Games'), description: t('All games in the catalogue, with the real state of their data.') }) }
export default async function Games({ params, searchParams }: { params: Params; searchParams: Search }) {
  const t = loc((await params).locale), s = await searchParams, status = one(s.status), q = one(s.q).trim().toLowerCase(), all = await pub(listGames)
  const rows = all.filter((g) => (!status || g.status === status) && (!q || g.name.toLowerCase().includes(q))), sections = [...new Set(rows.map((g) => g.section))]
  return <><h1>{t('Games')}</h1><p className="muted mt-2 max-w-[70ch]">{t('A game is available only when its data comes from a source we can name and its calculations are tested. The others are listed so you can see where they stand.')}</p>
    <form className="my-6 flex flex-wrap items-end gap-3"><div className="w-64"><label className="label" htmlFor="q">{t('Name')}</label><input id="q" name="q" className="field" defaultValue={one(s.q)} /></div><div><label className="label" htmlFor="status">{t('Status')}</label><select id="status" name="status" className="field" defaultValue={status}><option value="">{t('All')}</option>{(Object.keys(STATUS) as GameStatus[]).map((k) => <option key={k} value={k}>{t(STATUS[k])} ({all.filter((g) => g.status === k).length})</option>)}</select></div><button className="btn">{t('Filter')}</button></form>
    {!rows.length && <p>{t('No game matches these filters.')}</p>}
    <div className="flex flex-col gap-8">{sections.map((sec) => <section key={sec}><h2 className="mb-2">{t.any(sec)}</h2><div className="panel scroll-x"><table className="data"><thead><tr><th className="w-[30%]">{t('Game')}</th><th>{t('Status')}</th><th className="num">{t('Items')}</th><th className="num">{t('Builds')}</th><th>{t('Details')}</th></tr></thead><tbody>{rows.filter((g) => g.section === sec).map((g) => <tr key={g.slug}><th scope="row"><Link className="link" href={t.href(`/games/${g.slug}`)}>{g.name}</Link></th><td><Status t={t} s={g.status} /></td><td className="num">{g.items ? t.num(g.items) : '—'}</td><td className="num">{g.builds || '—'}</td><td className="muted min-w-64">{g.version ?? t.any(g.note)}</td></tr>)}</tbody></table></div></section>)}</div></>
}

export const dynamic = 'force-dynamic'

import { GameCover, coverOrder } from '@/components/game-cover'
import Link from 'next/link'
import { STATUS } from '@/components/ui'
import { listing } from '@/core/browse'
import { seriesList } from '@/games/series'
import { LiveForm } from '@/components/live-form'
import type { GameStatus } from '@/core/types'
import { listGames } from '@/modules/items'
import { pub } from '@/server/db'
import { loc, meta, one, type Params, type Search } from '@/server/page'

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: Search }) { const t = loc((await params).locale); return meta(t, '/games', { title: t('Games'), description: t('All games in the catalogue, with the real state of their data.'), index: !listing(await searchParams, ['q', 'status']).filtered }) }
export default async function Games({ params, searchParams }: { params: Params; searchParams: Search }) {
  const t = loc((await params).locale), s = await searchParams, status = one(s.status), q = one(s.q).trim().toLowerCase(), all = (await pub(listGames)).filter((g) => g.versionId)
  const rows = all.filter((g) => (!status || g.status === status) && (!q || g.name.toLowerCase().includes(q))), sections = [...new Set(rows.map((g) => g.section))]
  return <><h1>{t('Games')}</h1><p className="muted mt-2 max-w-[70ch]">{t('Every game here has data from a source we can name. Others appear as their data arrives.')}</p>
    <LiveForm className="filter-bar my-6 flex flex-wrap items-end gap-3"><div className="w-64"><label className="label" htmlFor="q">{t('Name')}</label><input id="q" name="q" className="field" defaultValue={one(s.q)} /></div><div><label className="label" htmlFor="status">{t('Status')}</label><select id="status" name="status" className="field" defaultValue={status}><option value="">{t('All')}</option>{(Object.keys(STATUS) as GameStatus[]).filter((k) => all.some((g) => g.status === k)).map((k) => <option key={k} value={k}>{t(STATUS[k])} ({all.filter((g) => g.status === k).length})</option>)}</select></div><button className="btn btn-main">{t('Filter')}</button></LiveForm>
    {!rows.length && <p className="readout">{t('No game matches these filters.')}</p>}
    <div className="flex flex-col gap-8">{sections.map((sec) => <section key={sec}><h2 className="mb-2">{t.any(sec)}</h2><ul className="rack">{rows.filter((g) => g.section === sec).sort((a,b) => coverOrder(a) - coverOrder(b)).map((g, i) => <GameCover key={g.slug} t={t} game={g} eager={sec === sections[0] && i < 5} />)}</ul></section>)}
      <section><h2 className="mb-2">{t('Series')}</h2><ul className="browse-links">{seriesList.map((x) => <li key={x.slug}><Link className="btn btn-sm" href={t.href(`/series/${x.slug}`)}>{t('{series} builds by character', { series: x.name })}</Link></li>)}</ul></section></div></>
}

export const dynamic = 'force-dynamic'

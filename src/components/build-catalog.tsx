import Link from 'next/link'
import { getAdapter } from '@/games/registry'
import type { T } from '@/lib/i18n'
import { listBuilds } from '@/modules/builds'
import { listGames } from '@/modules/items'
import { getDb, pub } from '@/server/db'
import { listing } from '@/core/browse'
import { one } from '@/server/page'
import { notFound } from 'next/navigation'
import { BuildTable } from './build-table'
import { LiveForm } from './live-form'
import { Empty, Pager } from './ui'

const Pick = ({ name, label, value, options }: { name: string; label: string; value: string; options: [string, string][] }) => <div><label className="label" htmlFor={name}>{label}</label><select id={name} name={name} className="field max-w-60" defaultValue={value}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>

/** The filters these lists understand. */
export const FILTERS = ['q', 'game', 'category', 'origin', 'author', 'freshness', 'sort'] as const

export async function BuildCatalog({ t, s, game, path }: { t: T; s: Record<string, string | string[] | undefined>; game?: string; path: string }) {
  const f = { q: one(s.q).trim(), game: game ?? one(s.game), category: one(s.category), origin: one(s.origin), author: one(s.author), freshness: one(s.freshness), sort: one(s.sort) === 'rating' ? 'rating' as const : one(s.sort) === 'recent' ? 'recent' as const : 'mixed' as const }
  // The order of a game never changes, so the pages of its list keep their builds. Across games it changes once a day.
  const seed = game ?? new Date().toISOString().slice(0, 10), { page } = listing(s, FILTERS)
  const [r, games] = await Promise.all([listBuilds(await getDb(), null, { ...f, seed, page }), game ? [] : pub(listGames)]), cats = game ? getAdapter(game)?.categories ?? [] : []
  if (page > r.pages) notFound()
  const link = (n: number) => { const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([k, v]) => v && v !== 'mixed' && !(game && k === 'game'))), ...(n > 1 && { page: String(n) }) }).toString(); return t.href(path) + (query && `?${query}`) }
  return <>{f.author && <p className="mt-4">{t('Builds by @{handle}', { handle: f.author })} <Link className="link" href={t.href(path)}>{t('See all builds')}</Link></p>}<LiveForm className="filter-bar mt-6 mb-4 flex flex-wrap items-end gap-3">{f.author && <input type="hidden" name="author" value={f.author} />}<div className="w-56"><label className="label" htmlFor="q">{t('Title or summary')}</label><input id="q" name="q" className="field" defaultValue={f.q} /></div>
    {!game && <Pick name="game" label={t('Game')} value={f.game} options={[['', t('All')], ...games.filter((g) => g.builds > 0).map((g): [string, string] => [g.slug, g.name])]} />}{cats.length > 0 && <Pick name="category" label={t('Category')} value={f.category} options={[['', t('All')], ...cats.map((c): [string, string] => [c.id, t.any(c.label)])]} />}
    <Pick name="origin" label={t('Origin')} value={f.origin} options={[['', t('All')], ['platform', t('Data optimized')], ['verified', t('Community verified')], ['community', t('Experimental')]]} />
    <Pick name="freshness" label={t('Data status')} value={f.freshness} options={[['', t('All')], ['current', t('Current')], ['awaiting_review', t('Awaiting review')], ['possibly_outdated', t('Possibly outdated')], ['outdated', t('Outdated')]]} />
    <Pick name="sort" label={t('Order')} value={f.sort} options={[['mixed', t('Mixed')], ['recent', t('Most recent')], ['rating', t('Best rated')]]} /><button className="btn">{t('Filter')}</button></LiveForm>
    <p className="muted mb-2 text-sm" role="status">{t('{n} builds', { n: r.total })}</p>
    {r.rows.length ? <BuildTable t={t} rows={r.rows} showGame={!game} /> : <Empty title={t('No build matches these filters')} action={<><Link className="btn" href={t.href(path)}>{t('Clear filters')}</Link>{game && <Link className="btn btn-main" href={t.href(`/games/${game}/builder`)}>{t('Create a build')}</Link>}</>} />}<Pager t={t} page={r.page} pages={r.pages} link={link} /></>
}

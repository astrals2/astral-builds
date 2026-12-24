import { itemImages } from '@/assets'
import { Art } from '@/components/art'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Crumbs, Empty, Pager } from '@/components/ui'
import { listing } from '@/core/browse'
import { getAdapter } from '@/games/registry'
import { browseItems, facets } from '@/modules/items'
import { pub } from '@/server/db'
import { gameImage, gameOr404, loc, meta, one, type Params, type Search } from '@/server/page'
const FILTERS = ['kind', 'type', 'rarity', 'q', 'sort']
type P = { params: Params<'game'>; searchParams: Search }
export async function generateMetadata({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), l = listing(await searchParams, FILTERS), page = l.page > 1 ? ` (${t('Page {page}', { page: l.page })})` : ''
  return meta(t, `/games/${g.slug}/items`, { title: t('{game} items', { game: g.name }) + page, description: t('Search {game} items by name, effect, type and stats.', { game: g.name }) + page, index: g.status === 'available' && g.items > 0 && !l.filtered, query: l.query, image: gameImage(g.slug, g.name) })
}
export default async function Items({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), a = getAdapter(g.slug), s = await searchParams, path = `/games/${g.slug}/items`
  const images = await itemImages(g.slug)
  const f = { kind: one(s.kind), type: one(s.type), rarity: one(s.rarity), q: one(s.q).trim(), sort: a && Object.hasOwn(a.statLabels, one(s.sort)) ? one(s.sort) : '' }
  const [r, x] = await Promise.all([pub((q) => browseItems(q, { game: g.slug, ...f, page: listing(s, FILTERS).page })), pub((q) => facets(q, g.slug, f.kind))]), counts = new Map<string, number>()
  if (r.page > r.pages) notFound()
  for (const i of r.rows) for (const k of Object.keys(i.stats)) counts.set(k, (counts.get(k) ?? 0) + 1)
  const cols = [...new Set([...(f.sort ? [f.sort] : []), ...[...counts].sort((m, n) => n[1] - m[1]).map(([k]) => k)])].slice(0, 5), qs = (o: Record<string, string>) => { const query = new URLSearchParams(Object.entries({ ...f, ...o }).filter(([, v]) => v)).toString(); return t.href(path) + (query && `?${query}`) }
  const pick = (name: 'kind' | 'type' | 'rarity', label: string, list: { v: string; n: number }[], show = (v: string) => v) => list.length > 1 && <div><label className="label" htmlFor={name}>{label}</label><select id={name} name={name} className="field max-w-56" defaultValue={f[name]}><option value="">{t('All')}</option>{list.map((o) => <option key={o.v} value={o.v}>{show(o.v)} ({o.n})</option>)}</select></div>
  return <><Crumbs t={t} items={[[t('Games'), '/games'], [g.name, `/games/${g.slug}`], [t('Items')]]} /><h1>{t('{game} items', { game: g.name })}</h1>
    <form className="mt-6 mb-4 flex flex-wrap items-end gap-3"><div className="w-60"><label className="label" htmlFor="q">{t('Name or effect')}</label><input id="q" name="q" className="field" defaultValue={f.q} /></div>{pick('kind', t('Kind'), x.kinds, (v) => t.any(a?.kinds[v] ?? v))}{pick('type', t('Type'), x.types)}{pick('rarity', t('Rarity'), x.rarities)}<button className="btn">{t('Filter')}</button></form>
    <p className="muted mb-2 text-sm" role="status">{t('{n} items', { n: t.num(r.total) })}</p>
    {r.rows.length ? <div className="inventory-list panel scroll-x"><table className="data"><thead><tr><th>{t('Name')}</th><th>{t('Type')}</th>{cols.map((c) => <th key={c} className="num" aria-sort={f.sort === c ? 'descending' : undefined}><Link className="link muted" rel="nofollow" href={qs({ sort: c })}>{t.any(a?.statLabels[c] ?? c)}{f.sort === c && ' ↓'}</Link></th>)}<th>{t('Effects')}</th></tr></thead><tbody>{r.rows.map((i) => <tr key={i.id}><th scope="row" className="min-w-44"><Art kind={i.kind} src={images[i.id]} className="thumbnail float-left me-2" /><Link className="link" href={t.href(`${path}/${i.id}`)}>{i.name}</Link></th><td className="muted">{i.type ?? t.any(a?.kinds[i.kind] ?? i.kind)}</td>{cols.map((c) => <td key={c} className="num">{i.stats[c] == null ? '—' : t.num(i.stats[c], 2)}</td>)}<td className="muted min-w-64"><span className="line-clamp-2">{i.effects.join(' · ')}</span></td></tr>)}</tbody></table></div> : <Empty title={t('No item matches these filters.')} action={<Link className="btn" href={t.href(path)}>{t('Clear filters')}</Link>} />}
    <Pager t={t} page={r.page} pages={r.pages} link={(n) => qs({ page: n > 1 ? String(n) : '' })} /></>
}

export const dynamic = 'force-dynamic'

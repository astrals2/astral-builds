import { itemImages } from '@/assets'
import { Art } from '@/components/art'
import Link from 'next/link'
import { Crumbs, Empty, fmt, Note, Prov } from '@/components/ui'
import { rankTiers, TIERS } from '@/core/tiers'
import { tierSpecs } from '@/games/tier-specs'
import { listBuilds } from '@/modules/builds'
import { getAux, itemsByKinds } from '@/modules/items'
import { getDb, pub } from '@/server/db'
import { gameImage, loc, meta, one, playable, type Params, type Search } from '@/server/page'
type P = { params: Params<'game'>; searchParams: Search }
export async function generateMetadata({ params }: P) { const p = await params, t = loc(p.locale), { game } = await playable(p.game); return meta(t, `/games/${p.game}/tier-list`, { title: t('{game} Tier List', { game: game.name }), description: t('A ranking computed from one stated measure, not an opinion.'), index: game.status === 'available' && !!tierSpecs[p.game], image: gameImage(game.slug, game.name) }) }
export default async function TierList({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), s = await searchParams, { game, adapter, versionId } = await playable(p.game), base = `/games/${game.slug}`, specs = tierSpecs[p.game] ?? [], spec = specs.find((x) => x.id === one(s.list)) ?? specs[0]
  const head = <><Crumbs t={t} items={[[t('Games'), '/games'], [game.name, base], [t('Tier list')]]} /><h1>{t('Tier list')}</h1></>
  const rated = versionId ? (await listBuilds(await getDb(), null, { game: p.game, sort: 'rating' })).rows.filter((b) => b.ratingCount >= 5) : []
  const community = <section className="mt-12"><h2 className="mb-2">{t('Community ranking')}</h2>{rated.length ? <ol className="list-decimal ps-6">{rated.map((b) => <li key={b.id}><Link className="link" href={t.href(`${base}/builds/${b.slug}`)}>{b.title}</Link> <span className="muted tabular-nums">{t.num(b.ratingAverage!)} ({b.ratingCount})</span></li>)}</ol> : <p className="muted max-w-[70ch]">{t('No build has five ratings yet. This list stays empty until there are enough votes to mean something.')}</p>}</section>
  if (!adapter || !spec) return <>{head}<div className="mt-6"><Empty title={t('There is no computed ranking for this game')}>{t('The data does not support a fair one: the best choice depends on effects our calculations do not cover.')}</Empty></div>{versionId && community}</>
  const metric = adapter.metrics.find((m) => m.id === spec.metric)!, rows = await pub(async (q) => spec.rows(await itemsByKinds(q, p.game, adapter.slots.find((x) => x.required)!.kinds), await getAux(q, p.game))), groups = [...new Set(rows.map((r) => r.group))].sort(), group = groups.includes(one(s.type)) ? one(s.type) : groups.length > 1 ? groups[0]! : ''
  const images = await itemImages(p.game)
  const ranked = rankTiers(rows.filter((r) => !group || r.group === group))
  return <>{head}<div className="mt-4"><Note><strong>{t.any(metric.label)}</strong> <Prov t={t} p={metric.provenance} /> <span lang="en">{spec.criteria}</span> {t('Tiers are positions: S is the top 5%, A up to 20%, B up to 50%, C up to 80%. Items with equal scores share a tier.')}</Note></div>
    <form className="my-6 flex flex-wrap items-end gap-3">{specs.length > 1 && <div><label className="label" htmlFor="list">{t('List')}</label><select id="list" name="list" className="field" defaultValue={spec.id}>{specs.map((x) => <option key={x.id} value={x.id}>{t.any(x.title)}</option>)}</select></div>}{groups.length > 1 && <div><label className="label" htmlFor="type">{t('Type')}</label><select id="type" name="type" className="field" defaultValue={group}>{groups.map((x) => <option key={x}>{x}</option>)}</select></div>}<button className="btn">{t('Show')}</button></form>
    <div className="tier-board">{TIERS.map((k) => { const list = ranked.filter((r) => r.tier === k); return list.length > 0 && <section key={k} aria-label={t('Tier {k}', { k })} className="grid grid-cols-[3rem_1fr] gap-x-3 p-3 sm:grid-cols-[4rem_1fr]"><h2 className="text-center text-3xl">{k}</h2><ul className="flex flex-wrap gap-x-5 gap-y-1.5 self-center">{list.map((r) => <li key={r.id} className="tabular-nums"><Link className="link" href={t.href(`${base}/items/${r.id}`)}><Art className="thumbnail" kind={adapter.slots.find((s) => s.required)?.kinds[0] ?? ''} src={images[r.id]} />{r.name}</Link> <span className="muted text-sm">{fmt(t, r.value, metric)}</span></li>)}</ul></section> })}</div>{community}</>
}

export const dynamic = 'force-dynamic'

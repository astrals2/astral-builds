import { itemImages } from '@/assets'
import { Art } from '@/components/art'
import Link from '@/components/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { ReportButton } from '@/components/build-actions'
import { Track } from '@/components/track'
import { BuildDigests } from '@/components/build-digest'
import { Crumbs, JsonLd, Note, Origin } from '@/components/ui'
import { subjectSlots, worthIndexing } from '@/core/browse'
import { getAdapter } from '@/games/registry'
import { seriesOf } from '@/games/series'
import { SITE_URL } from '@/lib/url'
import { spansGames } from '@/modules/browse'
import { listed } from '@/modules/builds'
import { getItem } from '@/modules/items'
import { buildNoun, itemDescription, itemTitle, subjectDescription } from '@/modules/seo'
import { buildsOf, membersOf, namesOf, uses } from '@/server/browse'
import { getDb } from '@/server/db'
import { gameImage, gameOr404, loc, meta, type Params } from '@/server/page'
type P = { params: Params<'game' | 'id'> }
const load = cache(async (game: string, id: string) => getItem(await getDb(), game, id, { catalogueOnly: true }))
/** Builds the item is the subject of, such as those of a character. An ordinary part of many builds has none. */
const about = cache(async (game: string, id: string, kind: string) => {
  const a = getAdapter(game), slots = a ? subjectSlots(a).filter((s) => s.kinds.includes(kind)) : []
  return (await Promise.all(slots.map((s) => buildsOf(game, 'slots', s.id, id)))).flat()
})
export async function generateMetadata({ params }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), x = await load(p.game, p.id), a = getAdapter(p.game)
  if (!x) return {}
  const { item } = x, own = await about(g.slug, item.id, item.kind), image = (await itemImages(g.slug))[item.id]
  return meta(t, `/games/${g.slug}/items/${item.id}`, {
    title: itemTitle(t, item, g.name, own.length && a ? buildNoun(a) : null), description: own.length ? subjectDescription(t, item.name, g.name, own.length, uses(g.slug, own[0]!.config.slots, await namesOf(g.slug), item.id)) : itemDescription(t, item, g.name, a),
    index: g.status === 'available' && !x.removed && worthIndexing(item, x.usedBy.filter((b) => listed({ visibility: 'published', freshness: b.freshness })).length), english: true, image: image ? { url: image, alt: item.name } : gameImage(g.slug, g.name),
  })
}
export default async function Item({ params }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), x = await load(p.game, p.id), a = getAdapter(p.game)
  if (!x) notFound()
  const series = seriesOf(g.slug), member = series?.kind === x.item.kind ? (await membersOf(series.slug, x.item.id))[0] : undefined, own = await about(g.slug, x.item.id, x.item.kind), subject = a && subjectSlots(a).some((s) => s.kinds.includes(x.item.kind)), image = (await itemImages(g.slug))[x.item.id]
  const others = x.usedBy.filter((b) => !own.some((o) => o.slug === b.slug))
  const { item } = x, base = `/games/${g.slug}`, stats = Object.entries(item.stats), show = (v: unknown) => (v == null ? '—' : typeof v === 'object' ? JSON.stringify(v).slice(0, 160) : String(v))
  return <><Track event="item_view" subject={`${g.slug}/${item.id}`.slice(0, 80)} /><Crumbs t={t} items={[[t('Games'), '/games'], [g.name, base], [t('Items'), `${base}/items`], [item.name]]} />
    <div className="item-lead"><Art className="item-portrait" eager src={image} kind={item.kind} alt={item.name} /><div><h1>{item.name}</h1><p className="muted mt-1">{[t.any(a?.kinds[item.kind] ?? item.kind), item.type, item.rarity && t('Rarity {r}', { r: item.rarity })].filter(Boolean).join(' · ')}</p></div></div>
    {x.removed && <div className="mt-4"><Note tone="warn">{t('This item is no longer in the latest game data.')}</Note></div>}
    <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]"><div className="flex min-w-0 flex-col gap-9">
      {own.length > 0 && a && <section><JsonLd data={{ '@context': 'https://schema.org', '@type': 'ItemList', name: `${item.name}: ${g.name}`, numberOfItems: own.length, itemListElement: own.slice(0, 20).map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.title, url: `${SITE_URL}${base}/builds/${b.slug}` })) }} /><h2 className="mb-3">{t('{name} {noun}', { name: item.name, noun: t(buildNoun(a)) })}</h2><BuildDigests t={t} game={g.slug} rows={own} skip={item.id} /></section>}
      {member && series && spansGames(member) && <p><Link className="link font-semibold" href={t.href(`/series/${series.slug}/${item.id}`)}>{t('{name} in every {series} game', { name: item.name, series: series.name })}</Link></p>}
      {!own.length && !x.usedBy.length && subject && <p className="muted">{t('No published build is about this yet. Put one together to see its numbers.')} <Link className="link" href={t.href(`${base}/builder`)}>{t('Create a build')}</Link></p>}
      {item.description && <p className="max-w-[70ch]" lang="en">{item.description}</p>}
      {item.effects.length > 0 && <section><h2 className="mb-2">{t('Effects')}</h2><ul className="list-disc ps-5" lang="en">{item.effects.map((e, i) => <li key={i}>{e}</li>)}</ul></section>}
      {stats.length > 0 && <section><h2 className="mb-2">{t('Stats')}</h2><div className="panel max-w-xl"><table className="data"><tbody>{stats.map(([k, v]) => <tr key={k}><th scope="row">{t.any(a?.statLabels[k] ?? k)}</th><td className="num">{t.num(v, 3)}</td></tr>)}</tbody></table></div></section>}
      <section><h2 className="mb-2">{t('Where to get it')}</h2><p className={item.acquisition ? '' : 'muted'}>{item.acquisition ?? t('Our source does not say.')}</p></section>
      {x.changes.length > 0 && <section><h2 className="mb-2">{t('Changes')}</h2><ul className="flex flex-col gap-2">{x.changes.map((c, i) => <li key={i}><strong>{c.version}</strong> <span className="muted">{t.date(c.at)}</span>{c.fields.map((f) => <span key={f.field} className="block text-sm">{t.any(a?.statLabels[f.field.replace(/^stats\./, '')] ?? f.field)}: {show(f.before)} → {show(f.after)}</span>)}</li>)}</ul></section>}
    </div><aside className="flex min-w-0 flex-col gap-8">
      {(others.length > 0 || !own.length) && <section><h2 className="mb-2">{t('Used by builds')}</h2>{others.length ? <ul className="flex flex-col gap-2">{others.map((b) => <li key={b.slug} className="flex flex-wrap items-center gap-2"><Link className="link" href={t.href(`${base}/builds/${b.slug}`)}>{b.title}</Link><Origin t={t} o={b.origin} /></li>)}</ul> : <p className="muted">{t('No published build uses it yet.')}</p>}</section>}
      {x.related.length > 0 && <section><h2 className="mb-2">{t('Similar items')}</h2><ul className="flex flex-col gap-1">{x.related.map((r) => <li key={r.id}><Link className="link" href={t.href(`${base}/items/${r.id}`)}>{r.name}</Link></li>)}</ul></section>}
      <section><h2 className="mb-2">{t('Source')}</h2>{x.source && <p><a className="link" href={item.sourceUrl ?? x.source.url} target="_blank" rel="noopener noreferrer">{x.source.name}</a><span className="muted block text-sm">{t('Licence')}: {x.source.licence}</span></p>}<p className="muted mt-1 text-sm">{x.versionLabel}, {t('updated {date}', { date: t.date(x.updatedAt) })}</p><div className="mt-2 -ms-2"><ReportButton type="item" id={`${g.slug}/${item.id}`} /></div></section>
    </aside></div></>
}

export const generateStaticParams = () => []

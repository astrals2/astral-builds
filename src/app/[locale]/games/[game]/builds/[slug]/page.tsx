import { itemImages } from '@/assets'
import { Art } from '@/components/art'
import Link from '@/components/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { BuildActions } from '@/components/build-actions'
import { BuildLinks } from '@/components/build-digest'
import { Comments } from '@/components/comments'
import { Issues } from '@/components/config-editor'
import { MetricTable, Working } from '@/components/results'
import { Cells, Crumbs, Delta, fmt, Freshness, JsonLd, Markdown, Note, Origin, Prov } from '@/components/ui'
import { SITE_URL } from '@/lib/url'
import { facetsOf, subjectSlots } from '@/core/browse'
import { unavailable } from '@/db/optional'
import { getAdapter } from '@/games/registry'
import { hubs } from '@/modules/browse'
import { getBuild, listed, listRevisions, type BuildDetail } from '@/modules/builds'
import { writtenBuild } from '@/modules/catalogue'
import { buildDescription } from '@/modules/seo'
import { buildsOf, countsOf, namesOf, uses } from '@/server/browse'
import { buildView } from '@/server/build-view'
import { getDb } from '@/server/db'
import { gameOr404, loc, meta, type Params } from '@/server/page'

const load = cache(async (game: string, slug: string) => getBuild(await getDb(), null, game, slug))
type P = { params: Params<'game' | 'slug'> }
const picture = (b: BuildDetail) => ({ url: `${SITE_URL}/og/${b.game}/${b.slug}?v=${b.revision}`, width: 1200, height: 630, alt: b.title })
/** Where the build belongs: the page of its class, or else of the character or weapon it is about. */
async function place(b: BuildDetail) {
  const a = getAdapter(b.game)!, base = `/games/${b.game}`, all = hubs(a, await countsOf(b.game)), value = (f: { from: string; id: string }) => (f.from === 'category' ? b.category : b.config.inputs[f.id])
  // The narrowest list comes first, because it is the most alike.
  const mine = facetsOf(a).flatMap((f) => all.filter((h) => h.facet.id === f.id && h.value.value === value(f))).sort((x, y) => x.n - y.n), names = await namesOf(b.game)
  const subjects = subjectSlots(a).flatMap((s) => { const id = b.config.slots[s.id], name = id && names.get(id); return id && name ? [{ slot: s.id, id, name }] : [] }), setting = mine.find((h) => h.facet.from === 'inputs')
  const parent: { label: string; path: string } | undefined = setting ? { label: setting.value.label, path: `${base}/builds/${setting.facet.id}/${setting.value.slug}` } : subjects[0] && { label: subjects[0].name, path: `${base}/items/${subjects[0].id}` }
  const near = [...(subjects[0] ? await buildsOf(b.game, 'slots', subjects[0].slot, subjects[0].id) : []), ...(mine[0] ? await buildsOf(b.game, mine[0].facet.from, mine[0].facet.id, mine[0].value.value) : [])]
  return { parent, hubs: mine, related: [...new Map(near.filter((x) => x.slug !== b.slug).map((x) => [x.slug, { slug: x.slug, title: x.title }])).values()].slice(0, 8) }
}
export async function generateMetadata({ params }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), b = await load(p.game, p.slug)
  if (!b) return { title: t('Build') }
  return meta(t, `/games/${g.slug}/builds/${b.slug}`, { title: t('{title} — {game} Build', { title: b.title, game: g.name }), description: buildDescription(t, b, g.name, uses(b.game, b.config.slots, await namesOf(b.game))), index: g.status === 'available' && listed(b), english: true, image: picture(b) })
}
export default async function Build({ params }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), b = await load(p.game, p.slug)
  // The cached page only knows public builds. The page for a missing one looks for a draft of the visitor.
  if (!b) {
    // Without the database a community build cannot be told from a missing one. An error is not cached; "not found" would be.
    if (unavailable() && !writtenBuild(p.game, p.slug)) throw new Error('This build cannot be read right now.')
    notFound()
  }
  const where = await place(b)
  const images = await itemImages(b.game)
  const v = await buildView(b.game, b.config, b.method?.objective), revisions = b.authorId ? await listRevisions(await getDb(), null, b.id) : [], { adapter } = v, path = `/games/${g.slug}/builds/${b.slug}`, worth = new Map(v.worth.map((w) => [w.slot, w.loss])), value = v.result.metrics[v.metric.id]
  return <article className="build-detail">
    <Crumbs t={t} items={[[t('Games'), '/games'], [g.name, `/games/${g.slug}`], [t('Builds'), `/games/${g.slug}/builds`], ...(where.parent ? [[t.any(where.parent.label), where.parent.path] as [string, string]] : []), [b.title]]} />
    <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Article', headline: b.title, description: b.summary, image: picture(b).url, url: SITE_URL + path, datePublished: b.createdAt, dateModified: b.updatedAt, inLanguage: 'en', author: b.authorName ? { '@type': 'Person', name: b.authorName, url: SITE_URL + t.href(`/creators/${b.authorHandle}`) } : { '@type': 'Organization', name: 'Astral Builds' }, about: { '@type': 'VideoGame', name: g.name } }} />
    <div className="build-lead"><div><h1>{b.title}</h1>{b.summary && <p className="mt-2 max-w-[70ch] text-lg">{b.summary}</p>}
    <div className="mt-3 mb-5 flex flex-wrap items-center gap-2"><Freshness t={t} f={b.freshness} /><Origin t={t} o={b.origin} /><span className="tag">{t.any(adapter.categories.find((c) => c.id === b.category)?.label ?? b.category)}</span>{b.difficulty && <span className="tag">{t('Difficulty {n} of 5', { n: b.difficulty })}</span>}<span className="muted text-sm">{b.authorHandle && <>{t('By')} <Link className="link" href={t.href(`/creators/${b.authorHandle}`)}>{b.authorName}</Link>, </>}{t('updated {date}', { date: t.date(b.updatedAt) })}, {b.versionLabel}</span></div>
    </div>
      <div className="build-score"><span>{t.any(v.metric.label)}</span><strong>{fmt(t, value, v.metric)}</strong><Prov t={t} p={v.metric.provenance} /></div>
    </div>
    <BuildActions id={b.id} game={b.game} slug={b.slug} title={b.title} authorId={b.authorId} revisions={revisions.map((r) => ({ revision: r.revision, note: r.note, at: new Date(r.at).toISOString() }))} />
    <div className="mt-6 flex flex-col gap-3">{b.freshnessNote && <Note tone="warn">{b.freshnessNote}</Note>}{b.forkedFrom && <p className="muted">{t('Based on')} <Link className="link" href={t.href(`/games/${b.game}/builds/${b.forkedFrom.slug}`)}>{b.forkedFrom.title}</Link></p>}
      {b.method && <Note><strong>{t('How this was found.')}</strong> {t('A search checked {n} combinations for the highest {metric}.', { n: t.num(b.method.evaluations), metric: t.any(v.metric.label) })} {b.method.exhaustive ? t('Every combination was checked. This is the best one under these settings.') : t('This is the best result found, not a proven maximum.')} {b.method.steps.map((s) => t.any(s)).join(' ')} {t('It has not been play-tested.')}</Note>}</div>
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-10">
        <section><h2>{t('Equipment')}</h2>
          <div className="loadout-strip loadout-full scroll-x">{adapter.slots.map((slot) => {
            const id = b.config.slots[slot.id], item = id && v.index.get(id)
            return item ? <Link key={slot.id} title={item.name} href={t.href(`/games/${b.game}/items/${item.id}`)}>
              <Art kind={item.kind} src={images[item.id]} className="thumbnail" />
              <span>{t.any(slot.label)}</span><span className="sr-only">{item.name}</span>
            </Link> : null
          })}</div><p className="muted mt-1 mb-3 text-sm">{t('Percentages show how much {metric} changes. Losses overlap, so they do not add up to 100%.', { metric: t.any(v.metric.label) })}</p>
          <ul className="equipment-notes">{adapter.slots.filter((s) => b.config.slots[s.id]).map((s) => { const id = b.config.slots[s.id]!, item = v.index.get(id), loss = worth.get(s.id), alt = v.swaps[s.id] ?? []; return <li key={s.id} className="flow-root px-4 py-3.5">
            <div className="flex flex-wrap items-baseline gap-x-3 break-words"><span className="muted w-40 shrink-0 text-sm" style={{ fontStretch: '88%' }}>{t.any(s.label)}</span><h3 className="flex-1">{item ? <Link className="link" href={t.href(`/games/${b.game}/items/${id}`)}>{item.name}</Link> : <span className="text-bad">{id}: {t('No longer in the data')}</span>}</h3>{loss != null && loss > 1e-9 && <span className="flex items-center gap-2 text-sm tabular-nums"><span className="w-28"><Cells value={loss} /></span><span>{t('without it')} <Delta t={t} v={-loss} /></span></span>}</div>
            {item && <div className="mt-1 min-w-0 wrap-anywhere text-[0.93rem] sm:ps-43">{item.effects.length > 0 && <p className="muted">{item.effects.join(' · ')}</p>}{Object.keys(item.stats).length > 0 && <p className="muted">{Object.entries(item.stats).slice(0, 6).map(([k, x]) => `${t.any(adapter.statLabels[k] ?? k)} ${t.num(x, 2)}`).join(' · ')}</p>}{item.acquisition && <p className="mt-1"><span className="font-semibold">{t('Where to get it')}:</span> {item.acquisition}</p>}
              {alt.length > 0 && <p className="mt-1"><span className="font-semibold">{t('Alternatives')}:</span> {alt.map((x, i) => <span key={x.itemId}>{i > 0 && ', '}<Link className="link" href={t.href(`/games/${b.game}/items/${x.itemId}`)}>{x.name}</Link> <Delta t={t} v={x.change} better={x.change > 0 === v.metric.higherIsBetter} /></span>)}</p>}</div>}
          </li> })}</ul></section>
        {b.guide && <section>{t.locale !== 'en' && b.origin === 'platform' && <p className="muted mb-3 text-sm">{t('This text is available in English only.')}</p>}<Markdown text={b.guide} lang={b.origin === 'platform' ? 'en' : undefined} /></section>}
        <section><h2 className="mb-3">{t('Show the working')}</h2><Working game={adapter.slug} result={v.result} /></section>
        {(where.related.length > 0 || where.hubs.length > 0) && <section><h2 className="mb-3">{t('Related builds')}</h2><BuildLinks t={t} game={b.game} rows={where.related} />{where.hubs.length > 0 && <ul className="browse-links mt-4">{where.hubs.map((h) => <li key={h.facet.id}><Link className="btn btn-sm" href={t.href(`/games/${b.game}/builds/${h.facet.id}/${h.value.slug}`)}>{t('All {name} builds', { name: t.any(h.value.label) })}</Link></li>)}</ul>}</section>}
        <Comments id={b.id} />
      </div>
      <aside className="flex min-w-0 flex-col gap-8">
        <section><h2 className="mb-1">{t('Results')}</h2><p className="mb-3 tabular-nums">{t.any(v.metric.label)}: <strong>{fmt(t, value, v.metric)}</strong></p><Issues issues={v.issues} /><MetricTable game={adapter.slug} now={v.result} /></section>
        {v.next.length > 0 && <section><h2 className="mb-2">{t('Next points')}</h2><div className="panel"><table className="data"><tbody>{v.next.map((m) => <tr key={m.input}><th scope="row">{t.any(m.label)} +{m.step}</th><td className="num"><Delta t={t} v={m.gain} /></td></tr>)}</tbody></table></div></section>}
        <section><h2 className="mb-2">{t('Assumptions')}</h2><div className="panel"><table className="data"><tbody>{adapter.inputs.map((i) => { const x = v.config.inputs[i.id]!; return <tr key={i.id}><th scope="row">{t.any(i.label)}</th><td className="num">{typeof x === 'boolean' ? (x ? t('Yes') : t('No')) : typeof x === 'number' ? `${t.num(x)}${i.unit ?? ''}` : t.any(Array.isArray(i.options) ? i.options.find((o) => o.value === x)?.label ?? x : x) || '—'}</td></tr> })}</tbody></table></div></section>
        <section><h2 className="mb-2">{t('What this does not cover')}</h2><ul className="muted list-disc ps-5">{adapter.limitations.map((l) => <li key={l}>{l}</li>)}</ul></section>
      </aside>
    </div>
  </article>
}

export const generateStaticParams = () => []

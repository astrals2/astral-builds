import Link from '@/components/link'
import { notFound } from 'next/navigation'
import { facetsOf, facetValue, isHub } from '@/core/browse'
import { BrowseLinks, BuildDigests } from '@/components/build-digest'
import { Crumbs, JsonLd } from '@/components/ui'
import { getAdapter } from '@/games/registry'
import { SITE_URL } from '@/lib/url'
import { hubs, type Digest } from '@/modules/browse'
import { hubDescription } from '@/modules/seo'
import { buildsOf, countsOf } from '@/server/browse'
import { gameImage, gameOr404, loc, meta, type Params } from '@/server/page'

/** Every build of a game with one choice in common, such as a class: /games/destiny-2/builds/class/hunter. */
type P = { params: Params<'game' | 'slug' | 'value'> }
async function load(params: P['params']) {
  // The first part shares its name with the address of a build, which stands at the same level.
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), a = getAdapter(g.slug), found = a && facetValue(a, p.slug, p.value)
  if (!a || !g.versionId || !found) notFound()
  const counts = await countsOf(g.slug), n = counts.of(found.facet.id, found.value.value)
  if (!n) notFound()
  const label = t.any(found.value.label)
  return { t, g, a, ...found, counts, n, label, title: t('{game} {label} Builds', { game: g.name, label }), rows: await buildsOf(g.slug, found.facet.from, found.facet.id, found.value.value), path: `/games/${g.slug}/builds/${p.slug}/${p.value}` }
}
export async function generateMetadata({ params }: P) {
  const x = await load(params), { t, g } = x
  return meta(t, x.path, { title: x.title, description: hubDescription(t, x.label, g.name, x.n, x.rows.slice(0, 5).map((b) => b.title)), index: g.status === 'available' && isHub(x.n, x.counts.total), image: gameImage(g.slug, g.name) })
}
export default async function Hub({ params }: P) {
  const x = await load(params), { t, g, a, facet, value, rows } = x, base = `/games/${g.slug}`, all = hubs(a, x.counts)
  const others = facetsOf(a).filter((f) => f.id !== facet.id), by = others.find((f) => f.from === 'inputs') ?? others[0], groups = by ? group(rows, by.from, by.id, by.values) : []
  const split = groups.filter((s) => s.value).length > 1
  return <><Crumbs t={t} items={[[t('Games'), '/games'], [g.name, base], [t('Builds'), `${base}/builds`], [x.label]]} />
    <JsonLd data={{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: x.title, url: SITE_URL + t.href(x.path), about: { '@type': 'VideoGame', name: g.name }, mainEntity: { '@type': 'ItemList', numberOfItems: x.n, itemListElement: rows.slice(0, 20).map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.title, url: `${SITE_URL}${base}/builds/${b.slug}` })) } }} />
    <h1>{x.title}</h1><p className="muted mt-2 max-w-[70ch]">{t('{n} builds in our data use this choice. The items and results come from each build.', { n: t.num(x.n) })}</p>
    <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-9">{split
        ? groups.map((s) => <section key={s.value?.value ?? ''}><h2 className="mb-3">{s.value ? all.some((h) => h.facet.id === by!.id && h.value.value === s.value!.value) ? <Link className="link" href={t.href(`${base}/builds/${by!.id}/${s.value.slug}`)}>{t.any(s.value.label)}</Link> : t.any(s.value.label) : t('More builds')}</h2><BuildDigests t={t} game={g.slug} rows={s.rows} full={4} /></section>)
        : <section><h2 className="mb-3">{t('Builds')}</h2><BuildDigests t={t} game={g.slug} rows={rows} full={12} /></section>}
        {x.n > rows.length && <p><Link className="link" href={t.href(`${base}/builds`)}>{t('See all builds')}</Link></p>}
      </div>
      <aside className="flex min-w-0 flex-col gap-8"><BrowseLinks t={t} base={base} list={all.filter((h) => h.facet.id !== facet.id || h.value.value !== value.value)} />
        <section><h2 className="mb-2">{t('What this does not cover')}</h2><ul className="muted list-disc ps-5">{a.limitations.map((l) => <li key={l}>{l}</li>)}</ul></section></aside>
    </div></>
}
function group(rows: Digest[], from: 'category' | 'inputs', id: string, values: { value: string; slug: string; label: string }[]) {
  const of = (b: Digest) => String(from === 'category' ? b.category : b.config.inputs[id] ?? ''), known = new Set(values.map((v) => v.value))
  return [...values.map((value) => ({ value, rows: rows.filter((b) => of(b) === value.value) })), { value: null, rows: rows.filter((b) => !known.has(of(b))) }].filter((s) => s.rows.length > 0)
}

export const generateStaticParams = () => []

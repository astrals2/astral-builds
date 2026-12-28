import Link from '@/components/link'
import { getAdapter } from '@/games/registry'
import type { T } from '@/lib/i18n'
import type { Digest, Hub } from '@/modules/browse'
import { namesOf, uses } from '@/server/browse'
import { fmt, Freshness, Origin } from './ui'

/** Builds with their items written out: the first ones in full, the others as links. `skip` is the item the page is already about. */
export async function BuildDigests({ t, game, rows, full = 6, skip }: { t: T; game: string; rows: Digest[]; full?: number; skip?: string }) {
  const a = getAdapter(game)!, names = await namesOf(game), rest = rows.slice(full)
  return <><ul className="panel divide-y">{rows.slice(0, full).map((b) => {
    const metric = a.metrics.find((m) => m.id === b.objective), value = metric && b.metrics[metric.id]
    return <li key={b.slug} className="px-4 py-3.5 wrap-anywhere">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><h3 className="flex-1 basis-56"><Link className="link" href={t.href(`/games/${game}/builds/${b.slug}`)}>{b.title}</Link></h3>{metric && value != null && <span className="text-sm tabular-nums">{t.any(metric.label)} <strong>{fmt(t, value, metric)}</strong></span>}</div>
      {b.summary && <p className="mt-1">{b.summary}</p>}
      <p className="muted mt-1 text-[0.93rem]">{uses(game, b.config.slots, names, skip).join(' · ')}</p>
      <div className="mt-2 flex flex-wrap gap-2"><Origin t={t} o={b.origin} /><Freshness t={t} f={b.freshness} /></div>
    </li>
  })}</ul>
  {rest.length > 0 && <><p className="mt-5 mb-2 font-semibold">{t('More builds')}</p><BuildLinks t={t} game={game} rows={rest} /></>}</>
}
export const BuildLinks = ({ t, game, rows }: { t: T; game: string; rows: { slug: string; title: string }[] }) =>
  <ul className="link-columns">{rows.map((b) => <li key={b.slug}><Link className="link" href={t.href(`/games/${game}/builds/${b.slug}`)}>{b.title}</Link></li>)}</ul>
/** Links to the pages of builds by class, category and so on. */
export const BrowseLinks = ({ t, base, list, heading: H = 'h2' }: { t: T; base: string; list: Hub[]; heading?: 'h2' | 'h3' }) => [...new Set(list.map((h) => h.facet.id))].map((id) => { const own = list.filter((h) => h.facet.id === id); return <section key={id}>
  <H className="mb-2">{t.any(own[0]!.facet.label)}</H>
  <ul className="browse-links">{own.map((h) => <li key={h.value.slug}><Link className="btn btn-sm" href={t.href(`${base}/builds/${id}/${h.value.slug}`)}>{t.any(h.value.label)} <span className="muted tabular-nums">{t.num(h.n)}</span></Link></li>)}</ul>
</section> })

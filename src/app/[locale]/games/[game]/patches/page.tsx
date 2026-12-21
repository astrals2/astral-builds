import Link from 'next/link'
import { Crumbs, Empty, Freshness } from '@/components/ui'
import { getAdapter } from '@/games/registry'
import { affectedBuilds, listChanges, listVersions } from '@/modules/content'
import { pub } from '@/server/db'
import { gameOr404, loc, meta, one, type Params, type Search } from '@/server/page'
type P = { params: Params<'game'>; searchParams: Search }
export async function generateMetadata({ params }: P) { const p = await params, t = loc(p.locale), g = await gameOr404(p.game); return meta(t, `/games/${g.slug}/patches`, { title: `${t('Data updates')} (${g.name})`, description: t('What changed in our {game} data, and which builds it affects.', { game: g.name }), index: false }) }
export default async function Patches({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game), a = getAdapter(p.game), wanted = one((await searchParams).v), versions = await pub((q) => listVersions(q, g.slug)), v = versions.find((x) => String(x.id) === wanted) ?? versions[0], show = (x: unknown) => (x == null ? '—' : typeof x === 'object' ? JSON.stringify(x).slice(0, 120) : String(x))
  if (!v) return <Empty title={t('There is no data for this game yet')} />
  const [changes, builds] = await Promise.all([pub((q) => listChanges(q, g.slug, v.id)), pub((q) => affectedBuilds(q, g.slug))]), KIND = { added: t('Added'), removed: t('Removed'), changed: t('Changed') } as Record<string, string>
  return <><Crumbs t={t} items={[[t('Games'), '/games'], [g.name, `/games/${g.slug}`], [t('Data updates')]]} /><h1>{t('Data updates')}</h1><p className="muted mt-2 max-w-[70ch]">{t('We compare each import with the one before it and recalculate every build. These are changes in our data, not official patch notes.')}</p>
    <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"><section className="min-w-0"><h2 className="mb-3">{v.label}</h2>{changes.length ? <div className="panel scroll-x"><table className="data"><thead><tr><th>{t('Item')}</th><th>{t('Change')}</th><th>{t('Details')}</th></tr></thead><tbody>{changes.map((c) => <tr key={c.itemId}><th scope="row">{c.change === 'removed' ? c.itemName : <Link className="link" href={t.href(`/games/${g.slug}/items/${c.itemId}`)}>{c.itemName}</Link>}</th><td>{KIND[c.change]}</td><td className="muted">{c.fields.map((f) => <span key={f.field} className="block">{t.any(a?.statLabels[f.field.replace(/^stats\./, '')] ?? f.field)}: {show(f.before)} → {show(f.after)}</span>)}</td></tr>)}</tbody></table></div> : <Empty title={t('First import')}>{t('There is nothing earlier to compare with. Changes appear here from the next update on.')}</Empty>}</section>
      <aside className="flex min-w-0 flex-col gap-8"><section><h2 className="mb-2">{t('Imports')}</h2><ul className="panel divide-y">{versions.map((x) => <li key={x.id}><Link aria-current={x.id === v.id ? 'page' : undefined} className="block rounded-md px-3 py-2 no-underline hover:bg-raised aria-[current]:bg-raised" href={t.href(`/games/${g.slug}/patches?v=${x.id}`)}><span className="font-semibold">{x.label}</span><span className="muted block text-sm tabular-nums">{t.date(x.at)} · +{x.added} −{x.removed} ~{x.changed}</span></Link></li>)}</ul></section>
        <section><h2 className="mb-2">{t('Builds to review')}</h2>{builds.length ? <ul className="flex flex-col gap-3">{builds.map((b) => <li key={b.slug}><Link className="link" href={t.href(`/games/${g.slug}/builds/${b.slug}`)}>{b.title}</Link> <Freshness t={t} f={b.freshness} /><span className="muted block text-sm">{b.note}</span></li>)}</ul> : <p className="muted">{t('No published build is affected.')}</p>}</section></aside></div></>
}

export const dynamic = 'force-dynamic'

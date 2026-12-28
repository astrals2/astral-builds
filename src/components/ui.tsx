import { CaretRight, CheckCircle, Clock, Flask, Info, Seal, SealCheck, Warning, WarningOctagon } from '@phosphor-icons/react/dist/ssr'
import Link from '@/components/link'
import type { ReactNode } from 'react'
import { formatValue } from '@/core/engine'
import type { GameStatus, MetricDef, Provenance } from '@/core/types'
import { HTML_LANG, type T } from '@/lib/i18n'
import { parseMarkdown, type Inline } from '@/lib/markdown'
import { SITE_URL } from '@/lib/url'

export const PROVENANCE: Record<Provenance, 'Official' | 'Calculated' | 'Estimated' | 'Tested' | 'Community' | 'Unverified'> = { official: 'Official', calculated: 'Calculated', estimated: 'Estimated', tested: 'Tested', community: 'Community', unverified: 'Unverified' }
export function Prov({ t, p }: { t: T; p: Provenance }) {
  return <span className="tag" style={{ color: `var(--prov-${p})`, borderColor: 'currentColor' }}>{t(PROVENANCE[p])}</span>
}
const FRESH = {
  current: ['Current', CheckCircle, 'var(--good)'], awaiting_review: ['Awaiting review', Clock, 'var(--warn)'], possibly_outdated: ['Possibly outdated', Warning, 'var(--warn)'],
  outdated: ['Outdated', WarningOctagon, 'var(--bad)'], legacy: ['Legacy', Clock, 'var(--muted)'], experimental: ['Experimental', Flask, 'var(--prov-community)'],
} as const
export function Freshness({ t, f }: { t: T; f: string }) {
  const [label, Icon, color] = FRESH[f as keyof typeof FRESH] ?? FRESH.outdated
  return <span className="tag" style={{ color, borderColor: 'currentColor' }}><Icon weight="bold" aria-hidden />{t(label)}</span>
}
const ORIGIN = { platform: ['Data optimized', Info], verified: ['Community verified', SealCheck], community: ['Experimental', Seal] } as const
export function Origin({ t, o }: { t: T; o: string }) {
  const [label, Icon] = ORIGIN[o as keyof typeof ORIGIN] ?? ORIGIN.community
  return <span className="tag"><Icon weight="bold" aria-hidden />{t(label)}</span>
}
export const STATUS = { available: 'Available', in_development: 'In development', awaiting_data: 'Awaiting data', legacy: 'Legacy' } as const
export function Status({ t, s }: { t: T; s: GameStatus }) {
  const color = { available: 'var(--good)', in_development: 'var(--warn)', awaiting_data: 'var(--muted)', legacy: 'var(--muted)' }[s]
  return <span className="tag" style={{ color, borderColor: 'currentColor' }}>{t(STATUS[s])}</span>
}
/** Twenty cells, like the active frames on a frame-data chart. The number always sits beside it. */
export function Cells({ value }: { value: number }) {
  const on = value > 0 ? Math.max(1, Math.round(Math.min(1, value) * 20)) : 0
  return <span className="cells" aria-hidden>{Array.from({ length: 20 }, (_, i) => <i key={i} className={i < on ? 'on' : undefined} />)}</span>
}
export function Delta({ t, v, better }: { t: T; v: number | null; better?: boolean | null }) {
  if (v == null) return <span className="muted">—</span>
  const flat = Math.abs(v) < 5e-5, good = better ?? v > 0
  return <span className={flat ? 'muted' : good ? 'text-good' : 'text-bad'}>{flat ? '0%' : `${v > 0 ? '+' : '−'}${t.num(Math.abs(v) * 100)}%`}</span>
}
export const fmt = (t: T, v: number | null | undefined, m: Pick<MetricDef, 'format' | 'digits'>) => formatValue(v, m.format, m.digits ?? 1, HTML_LANG[t.locale])

export function Crumbs({ t, items }: { t: T; items: [string, string?][] }) {
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, ...(path && { item: SITE_URL + t.href(path) }) })) }
  return <nav aria-label={t('Breadcrumb')} className="mb-3 text-sm">
    <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">{items.map(([name, path], i) => <li key={i} className="flex items-center gap-1.5 muted">{i > 0 && <CaretRight size={12} aria-hidden />}{path ? <Link className="link muted" href={t.href(path)}>{name}</Link> : <span aria-current="page">{name}</span>}</li>)}</ol>
    <JsonLd data={ld} />
  </nav>
}
/** "<" is escaped so user text cannot close the script element. */
export const JsonLd = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty-state px-5 py-7"><p className="font-semibold">{title}</p>{children && <div className="muted mt-1 max-w-[65ch]">{children}</div>}{action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}</div>
}
export function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  const Icon = tone === 'warn' ? Warning : Info
  return <div className="notice flex gap-2.5 bg-panel px-3.5 py-2.5 text-[0.94rem]"><Icon size={19} weight="bold" aria-hidden className={`mt-0.5 shrink-0 ${tone === 'warn' ? 'text-warn' : 'muted'}`} /><div className="min-w-0 max-w-[80ch]">{children}</div></div>
}
const Spans = ({ v }: { v: Inline[] }) => v.map((x, i) => x.type === 'link' ? <a key={i} className="link" href={x.href} rel="ugc nofollow noopener noreferrer" target="_blank">{x.text}</a> : x.type === 'bold' ? <strong key={i}>{x.text}</strong> : <span key={i}>{x.text}</span>)
export function Markdown({ text, lang }: { text: string; lang?: string }) {
  return <div className="prose" lang={lang}>{parseMarkdown(text).map((b, i) => b.type === 'ul' ? <ul key={i}>{b.items.map((x, j) => <li key={j}><Spans v={x} /></li>)}</ul> : b.type === 'p' ? <p key={i}><Spans v={b.inline} /></p> : b.type === 'h2' ? <h2 key={i}><Spans v={b.inline} /></h2> : <h3 key={i}><Spans v={b.inline} /></h3>)}</div>
}
/** The first and last pages and those around this one, so any page is a few clicks away. */
const around = (page: number, pages: number) => [...new Set([1, page - 10, page - 2, page - 1, page, page + 1, page + 2, page + 10, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
export function Pager({ t, page, pages, link }: { t: T; page: number; pages: number; link: (p: number) => string }) {
  if (pages <= 1) return null
  return <nav aria-label={t('Pages')} className="pager mt-4 flex flex-wrap items-center gap-3">
    {page > 1 && <Link className="btn btn-sm" href={link(page - 1)} rel="prev">{t('Previous')}</Link>}<span className="muted text-sm">{t('Page {page} of {pages}', { page, pages })}</span>{page < pages && <Link className="btn btn-sm" href={link(page + 1)} rel="next">{t('Next')}</Link>}
    <ul className="flex flex-wrap items-center gap-x-1 text-sm tabular-nums">{around(page, pages).map((n) => <li key={n}>{n === page ? <span aria-current="page" className="px-2 py-1.5 font-semibold">{t.num(n)}</span> : <Link className="link inline-block px-2 py-1.5" href={link(n)} aria-label={t('Go to page {page}', { page: n })}>{t.num(n)}</Link>}</li>)}</ul>
  </nav>
}

'use client'
import { useRef, useState } from 'react'
import { useT } from './i18n'

export interface Series { name: string; points: [number, number][] }
const W = 640, H = 260, L = 62, R = 12, TOP = 12, B = 42
/** One y axis, up to four series, crosshair on hover or arrow keys, and the same numbers as a table. */
export function LineChart({ series, x, y, format, title }: { series: Series[]; x: string; y: string; format: (n: number) => string; title: string }) {
  const t = useT(), ref = useRef<SVGSVGElement>(null), [at, setAt] = useState<number | null>(null)
  const xs = series[0]!.points.map((p) => p[0]), all = series.flatMap((s) => s.points.map((p) => p[1])), x0 = xs[0]!, x1 = xs[xs.length - 1]!
  const lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo || Math.abs(hi) || 1) * 0.08
  // Start at zero unless that would flatten the line; then the axis labels carry the real range.
  const y0 = lo >= 0 && lo < hi * 0.6 ? 0 : lo - pad, y1 = hi + pad
  const px = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R), py = (v: number) => H - B - ((v - y0) / (y1 - y0)) * (H - B - TOP)
  const ticks = [0, 1, 2, 3, 4].map((i) => y0 + ((y1 - y0) * i) / 4), tip = at == null ? null : at
  const move = (clientX: number) => { const r = ref.current!.getBoundingClientRect(), v = x0 + (((clientX - r.left) / r.width) * W - L) / (W - L - R) * (x1 - x0); setAt(xs.reduce((b, p, i) => (Math.abs(p - v) < Math.abs(xs[b]! - v) ? i : b), 0)) }
  return <figure className="panel p-3">
    <figcaption className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-sm"><strong>{title}</strong>{series.length > 1 && series.map((s, i) => <span key={s.name} className="flex items-center gap-1.5"><i className="h-0.5 w-4" style={{ background: `var(--series-${i + 1})` }} />{s.name}</span>)}</figcaption>
    <div className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="block w-full touch-pan-y" role="img" aria-label={`${title}. ${y} / ${x}`} tabIndex={0} onPointerMove={(e) => move(e.clientX)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setAt((a) => Math.min(xs.length - 1, Math.max(0, (a ?? -1) + (e.key === 'ArrowRight' ? 1 : -1)))) } }}>
        {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={py(v)} y2={py(v)} stroke="var(--line)" /><text x={L - 7} y={py(v) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">{format(v)}</text></g>)}
        {[x0, (x0 + x1) / 2, x1].map((v, i) => <text key={i} x={px(v)} y={H - B + 18} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fontSize="12" fill="var(--muted)">{t.num(v)}</text>)}
        <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" fontSize="12.5" fill="var(--ink)">{x}</text>
        {tip != null && <line x1={px(xs[tip]!)} x2={px(xs[tip]!)} y1={TOP} y2={H - B} stroke="var(--line-strong)" />}
        {series.map((s, i) => <polyline key={s.name} fill="none" stroke={`var(--series-${i + 1})`} strokeWidth="2" strokeLinejoin="round" points={s.points.map((p) => `${px(p[0])},${py(p[1])}`).join(' ')} />)}
        {tip != null && series.map((s, i) => <circle key={s.name} cx={px(xs[tip]!)} cy={py(s.points[tip]![1])} r="4.5" fill={`var(--series-${i + 1})`} stroke="var(--panel)" strokeWidth="2" />)}
      </svg>
      {tip != null && <div role="status" className="pointer-events-none absolute top-1 rounded-md border bg-bg px-2.5 py-1.5 text-sm tabular-nums shadow-[var(--shadow)]" style={px(xs[tip]!) > W / 2 ? { left: `${(L / W) * 100 + 1}%` } : { right: '2%' }}><div className="muted">{x}: {t.num(xs[tip]!)}</div>{series.map((s) => <div key={s.name}>{series.length > 1 && `${s.name}: `}<strong>{format(s.points[tip]![1])}</strong></div>)}</div>}
    </div>
    <details className="mt-1 px-1 text-sm"><summary className="muted w-fit py-1">{t('Show as a table')}</summary><div className="scroll-x max-h-64 overflow-y-auto"><table className="data"><thead><tr><th>{x}</th>{series.map((s) => <th key={s.name} className="num">{series.length > 1 ? s.name : y}</th>)}</tr></thead><tbody>{xs.map((v, i) => <tr key={v}><th scope="row">{t.num(v)}</th>{series.map((s) => <td key={s.name} className="num">{format(s.points[i]![1])}</td>)}</tr>)}</tbody></table></div></details>
  </figure>
}

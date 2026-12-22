'use client'
import { useState } from 'react'
import { formatValue, type Evaluation } from '@/core/engine'
import type { GameAdapter } from '@/core/types'
import { getAdapter } from '@/games/registry'
import { HTML_LANG } from '@/lib/i18n'
import { useT } from './i18n'
import { Delta, fmt, Prov } from './ui'

/** Only the final formatted value is text. Decorative frames never enter the accessible name. */
function Counter({ value, format }: { value: number; format: (n: number) => string }) {
  const [range, setRange] = useState([value, value] as const)
  if (range[1] !== value) setRange([range[1], value])
  const output = format(value)
  return <strong className="counter" key={value}>{output}
    {range[0] !== value && <span aria-hidden className="count-frames">{Array.from({length:9}, (_, i) =>
      <i key={i} data-value={format(range[0] + (value - range[0]) * i / 8)} />)}</span>}
  </strong>
}

export const METRIC_GROUPS = { offence: 'Offence', defence: 'Defence', utility: 'Utility', cost: 'Cost' } as const
/** Takes the game's address, not the adapter: adapters hold functions, which a server page cannot pass down. */
export function MetricTable({ game, now, base, goal }: { game: string; goal?: string; now: Evaluation['result']; base?: Evaluation['result'] | null }) {
  const t = useT(), adapter = getAdapter(game)!
  const highlights = adapter.metrics.filter((m) => m.objective && now.metrics[m.id] != null)
    .sort((a, b) => Number(b.id === goal) - Number(a.id === goal)).slice(0, 2)
  return <div className="instruments">
    {highlights.length > 0 && <dl className="objectives">{highlights.map((m) =>
      <div key={m.id}>
        <dt>{t.any(m.label)}</dt>
        <dd><Counter value={now.metrics[m.id]!} format={(n) => fmt(t, n, m)} />
          <Prov t={t} p={m.provenance} /></dd>
      </div>)}</dl>}
    <div className="scroll-x"><table className="data">
    <thead><tr><th>{t('Metric')}</th>{base && <th className="num">{t('Before')}</th>}<th className="num">{base ? t('Now') : t('Value')}</th>{base && <th className="num">{t('Change')}</th>}<th>{t('How we know')}</th></tr></thead>
    {(Object.keys(METRIC_GROUPS) as (keyof typeof METRIC_GROUPS)[]).map((g) => { const list = adapter.metrics.filter((m) => m.group === g && (now.metrics[m.id] != null || base?.metrics[m.id] != null)); return list.length > 0 && <tbody key={g}>
      <tr><th colSpan={5} scope="rowgroup" className="muted! pt-4! text-sm!">{t(METRIC_GROUPS[g])}</th></tr>
      {list.map((m) => { const a = base?.metrics[m.id], b = now.metrics[m.id]; return <tr key={m.id}><th scope="row">{t.any(m.label)}</th>{base && <td className="num muted">{fmt(t, a, m)}</td>}<td className="num font-semibold"><span key={b} className="signal">{fmt(t, b, m)}</span></td>
        {base && <td className="num">{a == null || b == null ? '—' : a === 0 ? (b === 0 ? <span className="muted">0%</span> : <span className={b > 0 === m.higherIsBetter ? 'text-good' : 'text-bad'}>{b > 0 ? '+' : '−'}{fmt(t, Math.abs(b), m)}</span>) : <Delta t={t} v={(b - a) / Math.abs(a)} better={b > a === m.higherIsBetter} />}</td>}<td><Prov t={t} p={m.provenance} /></td></tr> })}
    </tbody> })}
  </table></div></div>
}
export function Working({ game, result }: { game: string; result: Evaluation['result'] }) {
  const t = useT(), adapter = getAdapter(game)!
  return <div className="flex flex-col gap-4">
    <div className="panel scroll-x"><table className="data"><thead><tr><th>{t('Step')}</th><th className="num">{t('Value')}</th><th>{t('Detail')}</th></tr></thead><tbody>{result.steps.map((s, i) => <tr key={i}><th scope="row">{t.any(s.label)}</th><td className="num">{formatValue(s.value, s.format, 2, HTML_LANG[t.locale])}</td><td className="muted">{s.detail}</td></tr>)}</tbody></table></div>
    {adapter.formulas.map((f) => <Formula key={f.id} f={f} />)}
  </div>
}
export function Formula({ f }: { f: GameAdapter['formulas'][number] }) {
  const t = useT()
  return <div className="panel p-4" id={`formula-${f.id}`}><div className="flex flex-wrap items-center gap-2"><h3>{f.name}</h3><Prov t={t} p={f.provenance} /></div>
    <p className="scroll-x my-2 rounded-md bg-raised px-3 py-2 tabular-nums"><code className="font-sans">{f.expression}</code></p>
    <dl className="grid gap-x-4 gap-y-1 text-[0.93rem] sm:grid-cols-[auto_1fr]">{f.variables.map((v) => <div key={v.symbol} className="contents"><dt className="font-semibold">{v.symbol}</dt><dd className="muted">{v.meaning}</dd></div>)}</dl>
    {f.notes && <p className="muted mt-2 max-w-[75ch] text-sm">{f.notes}</p>}<p className="mt-2 text-sm"><a className="link" href={f.sourceUrl} target="_blank" rel="noopener noreferrer">{t('Formula source')}</a></p></div>
}

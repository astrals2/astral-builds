'use client'
import { ArrowSquareOut, X } from '@phosphor-icons/react'
import { useDeferredValue, useMemo, useState } from 'react'
import { contextFrom, evaluateContext, inputOptions } from '@/core/engine'
import type { BuildConfig, GameItem, InputDef, Issue, MetricDef, SlotDef } from '@/core/types'
import { Dialog } from './dialog'
import type { GameData } from './game-data'
import { useT } from './i18n'
import { Delta, fmt } from './ui'

export const statLine = (data: GameData, i: GameItem, max = 4) => Object.entries(i.stats).slice(0, max).map(([k, v]) => `${data.adapter.statLabels[k] ?? k} ${v}`).join(' · ')

export function ItemPicker({ data, config, slot, metric, onPick, onClose }: { data: GameData; config: BuildConfig; slot: SlotDef; metric: MetricDef | undefined; onPick: (id: string | null) => void; onClose: () => void }) {
  const t = useT(), [q, setQ] = useState(''), [type, setType] = useState(''), find = useDeferredValue(q.trim().toLowerCase())
  const { rows, types, now } = useMemo(() => {
    const ctx = contextFrom(config, data.index, data.aux), now = metric ? evaluateContext(data.adapter, ctx).result.metrics[metric.id] ?? null : null
    const fits = data.items.filter((i) => slot.kinds.includes(i.kind) && (data.adapter.accepts?.(ctx, slot, i) ?? true))
    const rows = fits.map((item) => {
      const v = metric ? evaluateContext(data.adapter, contextFrom({ ...config, slots: { ...config.slots, [slot.id]: item.id } }, data.index, data.aux)).result.metrics[metric.id] ?? null : null
      return { item, v, text: `${item.name} ${item.effects.join(' ')}`.toLowerCase() }
    })
    rows.sort((a, b) => (b.v ?? -Infinity) - (a.v ?? -Infinity) || a.item.name.localeCompare(b.item.name))
    return { rows, now, types: [...new Set(fits.flatMap((i) => (i.type ? [i.type] : [])))].sort() }
  }, [data, config, slot, metric])
  const shown = rows.filter((r) => (!type || r.item.type === type) && (!find || r.text.includes(find)))
  return <Dialog title={`${t('Choose')}: ${t.any(slot.label)}`} onClose={onClose} wide>
    <div className="grid gap-2 sm:grid-cols-[1fr_14rem]">
      <input autoFocus className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Filter by name or effect')} aria-label={t('Filter by name or effect')} />
      {types.length > 1 && <select className="field" aria-label={t('Type')} value={type} onChange={(e) => setType(e.target.value)}><option value="">{t('All types')}</option>{types.map((x) => <option key={x}>{x}</option>)}</select>}
    </div>
    <p className="muted mt-2 text-sm" role="status">{t('{n} items', { n: shown.length })}{metric && <> · {t('Sorted by {metric} in your current build', { metric: t.any(metric.label) })}</>}{shown.length > 80 && <> · {t('Showing the first 80')}</>}</p>
    <ul className="mt-2 divide-y">
      {!slot.required && config.slots[slot.id] && <li><button type="button" className="w-full px-2 py-2.5 text-start hover:bg-raised" onClick={() => onPick(null)}>{t('Leave empty')}</button></li>}
      {shown.slice(0, 80).map(({ item, v }) => <li key={item.id}><button type="button" aria-current={config.slots[slot.id] === item.id || undefined} className="flex w-full items-start gap-3 px-2 py-2.5 text-start hover:bg-raised aria-[current]:bg-raised" onClick={() => onPick(item.id)}>
        <span className="min-w-0 flex-1"><span className="font-semibold">{item.name}</span>{item.type && <span className="muted ms-2 text-sm">{item.type}</span>}<span className="muted block truncate text-sm">{item.effects.join(' · ') || statLine(data, item)}</span></span>
        {metric && v != null && <span className="shrink-0 text-end text-sm tabular-nums"><span className="block">{fmt(t, v, metric)}</span>{now ? <Delta t={t} v={(v - now) / Math.abs(now)} better={v > now === metric.higherIsBetter} /> : null}</span>}
      </button></li>)}
    </ul>
    {!shown.length && <p className="muted py-6 text-center">{t('No item matches these filters.')}</p>}
  </Dialog>
}

function Field({ def, config, data, onChange }: { def: InputDef; config: BuildConfig; data: GameData; onChange: (v: string | number | boolean) => void }) {
  const t = useT(), v = config.inputs[def.id], id = `in-${def.id}`
  if (def.type === 'boolean') return <label className="flex min-h-10 items-start gap-2 pt-1.5 text-[0.93rem]"><input id={id} type="checkbox" className="mt-1 size-4 shrink-0" checked={v === true} onChange={(e) => onChange(e.target.checked)} /><span>{t.any(def.label)}{def.help && <span className="muted block text-sm">{t.any(def.help)}</span>}</span></label>
  return <div><label className="label" htmlFor={id}>{t.any(def.label)}{def.unit ? ` (${def.unit})` : ''}</label>
    {def.type === 'select' ? <select id={id} className="field" value={String(v)} onChange={(e) => onChange(e.target.value)}>{inputOptions(def, contextFrom(config, data.index, data.aux)).map((o) => <option key={o.value} value={o.value}>{t.any(o.label)}</option>)}</select>
      : <NumberField id={id} def={def} value={Number(v)} onChange={onChange} />}
    {def.help && <p className="muted mt-1 text-sm">{t.any(def.help)}</p>}</div>
}
/** Keeps what is being typed; only sends complete, in-range numbers. */
function NumberField({ id, def, value, onChange }: { id: string; def: InputDef; value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(String(value)), [seen, setSeen] = useState(value)
  if (seen !== value) { setSeen(value); if (Number(text) !== value) setText(String(value)) }
  const clamp = (n: number) => Math.min(def.max ?? Infinity, Math.max(def.min ?? -Infinity, n))
  return <input id={id} type="number" inputMode="decimal" className="field tabular-nums" value={text} min={def.min} max={def.max} step={def.step ?? 'any'}
    onChange={(e) => { setText(e.target.value); const n = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(n) && n === clamp(n)) onChange(n) }}
    onBlur={() => { const n = text === '' || !Number.isFinite(Number(text)) ? value : clamp(Number(text)); setText(String(n)); if (n !== value) onChange(n) }} />
}
export const GROUPS = { attributes: 'Attributes', conditions: 'Conditions', target: 'Target and scenario' } as const

export function ConfigEditor({ data, config, metric, onChange, locked }: { data: GameData; config: BuildConfig; metric: MetricDef | undefined; onChange: (c: BuildConfig) => void; locked?: (slot: string) => boolean }) {
  const t = useT(), [open, setOpen] = useState<string | null>(null), { adapter } = data
  const groups = [...new Set(adapter.slots.map((s) => s.group))], slot = adapter.slots.find((s) => s.id === open)
  const set = (id: string, v: string | null) => onChange({ ...config, slots: { ...config.slots, [id]: v } })
  return <div className="flex flex-col gap-6">
    {groups.map((g) => { const slots = adapter.slots.filter((s) => s.group === g && !(s.kinds.every((k) => !data.items.some((i) => i.kind === k)))); return slots.length > 0 && <section key={g} aria-label={t.any(g)}>
      <h2 className="mb-2">{t.any(g)}</h2>
      <ul className="panel divide-y">{slots.map((s) => { const id = config.slots[s.id], item = id ? data.index.get(id) : undefined; return <li key={s.id} className="flex items-center gap-1 pe-1.5">
        <button type="button" disabled={locked?.(s.id)} className="flex min-w-0 flex-1 items-baseline gap-3 rounded-md px-3 py-2.5 text-start enabled:hover:bg-raised" onClick={() => setOpen(s.id)}>
          <span className="muted w-24 shrink-0 text-sm" style={{ fontStretch: '88%' }}>{t.any(s.label)}</span>
          <span className="min-w-0 flex-1">{item ? <><span className="font-semibold">{item.name}</span><span className="muted block truncate text-sm">{item.effects.join(' · ') || statLine(data, item)}</span></> : <span className={id ? 'text-bad' : 'muted'}>{id ? t('No longer in the data') : t('Empty')}</span>}</span>
        </button>
        {item && <a className="btn btn-quiet btn-sm" target="_blank" href={t.href(`/games/${adapter.slug}/items/${item.id}`)} aria-label={t('Open {name} in a new tab', { name: item.name })}><ArrowSquareOut size={16} aria-hidden /></a>}
        {id && !s.required && <button type="button" className="btn btn-quiet btn-sm" onClick={() => set(s.id, null)} aria-label={t('Remove {name}', { name: item?.name ?? id })}><X size={16} aria-hidden /></button>}
      </li> })}</ul>
    </section> })}
    {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => { const defs = adapter.inputs.filter((i) => i.group === g); return defs.length > 0 && <section key={g} aria-label={t(GROUPS[g])}>
      <h2 className="mb-2">{t(GROUPS[g])}</h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] items-start gap-x-4 gap-y-3">{defs.map((d) => <Field key={d.id} def={d} config={config} data={data} onChange={(v) => onChange({ ...config, inputs: { ...config.inputs, [d.id]: v } })} />)}</div>
    </section> })}
    {slot && <ItemPicker data={data} config={config} slot={slot} metric={metric} onClose={() => setOpen(null)} onPick={(id) => { set(slot.id, id); setOpen(null) }} />}
  </div>
}
export function Issues({ issues }: { issues: Issue[] }) {
  const t = useT()
  return issues.length === 0 ? null : <ul className="mb-3 flex flex-col gap-1.5" aria-label={t('Problems')}>{issues.map((i, n) => <li key={n} className={`rounded-md border px-3 py-1.5 text-[0.93rem] ${i.level === 'error' ? 'border-bad' : 'border-warn'}`}><strong className={i.level === 'error' ? 'text-bad' : 'text-warn'}>{i.level === 'error' ? t('Not possible in the game') : t('Check this')}:</strong> {i.message}</li>)}</ul>
}

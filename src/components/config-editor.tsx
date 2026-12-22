'use client'
import { ArrowSquareOut, X } from '@phosphor-icons/react'
import { useDeferredValue, useMemo, useState } from 'react'
import { contextFrom, evaluateContext, inputOptions } from '@/core/engine'
import type { BuildConfig, GameItem, InputDef, Issue, MetricDef, SlotDef } from '@/core/types'
import { subjectArt } from '@/assets/subject'
import { Mannequin } from './mannequin'
import { archetypeOf } from '@/games/presentation'
import { Art } from './art'
import { Inspect, ItemArt } from './equipment'
import { Dialog } from './dialog'
import type { GameData } from './game-data'
import { useT } from './i18n'
import { Delta, fmt, Prov } from './ui'

const statLine = (t: ReturnType<typeof useT>, data: GameData, i: GameItem, max = 4) => Object.entries(i.stats).slice(0, max).map(([k, v]) => `${t.any(data.adapter.statLabels[k] ?? k)} ${t.num(v, 4)}`).join(' · ')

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
  const current = data.index.get(config.slots[slot.id] ?? '')
  const [hovered, setHovered] = useState<string>()
  const shown = rows.filter((r) => (!type || r.item.type === type) && (!find || r.text.includes(find)))
  const candidate = shown.find(({item}) => item.id === hovered)
  return <Dialog title={`${t('Choose')}: ${t.any(slot.label)}`} onClose={onClose} wide>
    <div className="picker-top">
      <div className="picker-compare">
        <div>{current && <ItemArt data={data} item={current} />}<span><small>{t('Current setup')}</small><strong>{current?.name ?? t('Empty')}</strong></span></div>
        {metric && <div><span><small>{t.any(metric.label)}</small><strong>{fmt(t, now, metric)}{candidate && <> {'\u2192'} {fmt(t, candidate.v, metric)}</>}</strong></span><Prov t={t} p={metric.provenance} /></div>}
      </div>
    <div className="grid gap-2 sm:grid-cols-[1fr_14rem]">
      <input autoFocus className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Filter by name or effect')} aria-label={t('Filter by name or effect')} />
      {types.length > 1 && <select className="field" aria-label={t('Type')} value={type} onChange={(e) => setType(e.target.value)}><option value="">{t('All types')}</option>{types.map((x) => <option key={x}>{x}</option>)}</select>}
    </div>
    </div>
    <p className="muted mt-2 text-sm" role="status">{t('{n} items', { n: shown.length })}{metric && <> · {t('Sorted by {metric} in your current build', { metric: t.any(metric.label) })}</>}{shown.length > 80 && <> · {t('Showing the first 80')}</>}</p>
    <ul className="inventory">
      {!slot.required && config.slots[slot.id] && <li><button type="button" className="choice justify-center" onClick={() => onPick(null)}>{t('Leave empty')}</button></li>}
      {shown.slice(0, 80).map(({ item, v }) => <li key={item.id}><Inspect data={data} item={item}><button type="button" aria-current={config.slots[slot.id] === item.id || undefined} className="choice" onFocus={() => setHovered(item.id)} onBlur={() => setHovered(undefined)} onPointerEnter={() => setHovered(item.id)} onPointerLeave={() => setHovered(undefined)} onClick={() => onPick(item.id)}>
        <ItemArt data={data} item={item} className="slot-art" />
        <span className="min-w-0 w-full flex-1"><span className="font-semibold">{item.name}</span>{item.type && <span className="muted block text-sm">{item.type}</span>}<span className="muted line-clamp-2 text-sm">{item.effects.join(' · ') || statLine(t, data, item)}</span></span>
        {metric && v != null && <span className="flex w-full justify-between gap-1 text-end text-sm tabular-nums"><span className="block">{fmt(t, v, metric)}</span>{now ? <Delta t={t} v={(v - now) / Math.abs(now)} better={v > now === metric.higherIsBetter} /> : null}</span>}
      </button></Inspect></li>)}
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
  const kinds = useMemo(() => new Set(data.items.map((i) => i.kind)), [data.items])
  const available = adapter.slots.filter((s) => s.kinds.some((k) => kinds.has(k)))
  const layout = archetypeOf(adapter.slug)
  const groups = [...new Set(available.map((s) => s.group))].map((name, index) => {
    const slots = available.filter((s) => s.group === name)
    const has = (...types: string[]) => slots.some((s) => s.kinds.some((k) => types.includes(k)))
    let placement = 'rack'
    if (layout === 'arsenal') placement = index === 0 ? 'centre' : index === 1 ? 'mods' : 'rack'
    if (layout === 'champion') placement = index === 0 ? 'portrait' : has('boots', 'item') ? 'belt' : 'side'
    if (layout === 'paperdoll') placement = has('head','chest','arms','legs','helm','helmet','body') ? 'armour'
      : has('weapon','mainhand','offhand','shield') ? 'hands' : 'trinkets'
    return { name, slots, placement }
  })
  const armour = groups.filter((g) => g.placement === 'armour')
  const fitted = armour.length === 1 && armour[0]?.slots.length === 4 && groups.filter((g) => g.placement === 'hands').length === 1
  const costs = layout === 'arsenal' ? adapter.metrics.filter((m) => m.group === 'cost') : []
  const values = costs.length ? evaluateContext(adapter, contextFrom(config, data.index, data.aux)).result.metrics : {}
  const slot = adapter.slots.find((s) => s.id === open)
  const [change, setChange] = useState<{ slot: string; config: BuildConfig; before: number; after: number; goal: string }>()
  function set(id: string, v: string | null) {
    const next = { ...config, slots: { ...config.slots, [id]: v } }
    if (metric) {
      const score = (c: BuildConfig) => evaluateContext(adapter, contextFrom(c, data.index, data.aux)).result.metrics[metric!.id]
      const before = score(config), after = score(next)
      if (before != null && after != null) setChange({ slot:id, config:next, before, after, goal:metric.id })
    }
    onChange(next)
  }
  return <div className="flex min-w-0 flex-col gap-6" data-layout={layout}>
    <p className="equip-hint">{t('Select a slot to equip or replace an item.')}</p>
    <div className="equipment-stage" data-fitted={fitted}>
    {groups.map(({ name: g, slots, placement }) => <section key={g} data-zone={placement} aria-label={t.any(g)}>
      {placement === 'armour' && <Mannequin />}
      <div className="group-label">
        <h2>{t.any(g)}</h2>
        <span className="slot-track" aria-hidden>{slots.map((s) => <i key={s.id} className={data.index.has(config.slots[s.id] ?? '') ? 'filled' : ''} />)}</span>
        <span className="muted text-sm tabular-nums">{t('{n} of {total} equipped', { n: slots.filter((s) => data.index.has(config.slots[s.id] ?? '')).length, total: slots.length })}</span>
      </div>
      {placement === 'mods' && <div className="drain">{costs.map((m) => values[m.id] != null && <span key={m.id}>
        {t.any(m.label)} <strong>{fmt(t, values[m.id], m)}</strong> <Prov t={t} p={m.provenance} />
      </span>)}</div>}
      <ul className="sockets">{slots.map((s) => {
        const id = config.slots[s.id], item = id ? data.index.get(id) : undefined
        const icon = item && data.images[item.id]
        const portrait = subjectArt(icon)
        return <li key={s.id} className="socket" data-filled={!!item}>
        <Inspect data={data} item={item}>
          <button type="button" disabled={locked?.(s.id)} className="slot-trigger" aria-haspopup="dialog" onClick={() => setOpen(s.id)}>
            <span className="muted text-sm">{t.any(s.label)}</span>
            {item ? <Art key={item.id} kind={item.kind} src={portrait ?? icon} fallback={portrait ? icon : undefined} eager={placement === 'centre' || placement === 'portrait'} className="slot-art signal" /> : <Art key="vacant" kind="" className="slot-art vacant" />}
            <span>{item ? <><strong>{item.name}</strong><span className="muted mt-1 line-clamp-2 text-sm">{item.effects.join(' ') || statLine(t, data, item)}</span></> : <span className={id ? 'text-bad' : 'slot-prompt'}>{id ? t('No longer in the data') : t('Choose item')}</span>}</span>
          </button>
        </Inspect>
        {metric && change?.config === config && change.slot === s.id && change.goal === metric.id &&
          <div role="status" className="slot-change" key={id ?? 'empty'}>
            <span>{t.any(metric.label)}</span>
            <strong>{fmt(t, change.before, metric)} {'\u2192'} {fmt(t, change.after, metric)}</strong>
            {change.before !== 0 && <Delta t={t} v={(change.after-change.before)/Math.abs(change.before)} better={(change.after > change.before) === metric.higherIsBetter} />}
          </div>}
        {id && <div className="socket-actions">
        {item && <a className="btn btn-quiet btn-sm" target="_blank" href={t.href(`/games/${adapter.slug}/items/${item.id}`)} aria-label={t('Open {name} in a new tab', { name: item.name })}><ArrowSquareOut size={16} aria-hidden /></a>}
        {id && !s.required && <button type="button" className="btn btn-quiet btn-sm" onClick={() => set(s.id, null)} aria-label={t('Remove {name}', { name: item?.name ?? id })}><X size={16} aria-hidden /></button>}
        </div>}
      </li> })}</ul>
    </section>)}
    </div>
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

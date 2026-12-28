'use client'
import { Inspect, ItemArt } from './equipment'

import Link from '@/components/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { contextFrom, decodeBuild, encodeBuild, evaluateContext, sanitizeConfig } from '@/core/engine'
import type { OptimizeResult } from '@/core/optimizer'
import type { BuildConfig } from '@/core/types'
import { ConfigEditor, Issues } from './config-editor'
import { track, type GameData } from './game-data'
import { useT } from './i18n'
import type { Job } from './optimizer.worker'
import { MetricTable } from './results'
import { fmt, Note } from './ui'
import { firstConfig, LoadGame } from './workbench'

export const Optimizer = ({ game, version }: { game: string; version: number }) => <LoadGame game={game} version={version}>{(d) => <Panel game={game} data={d} />}</LoadGame>

const key = (g: string) => `owned:${g}`
function Panel({ game, data }: { game: string; data: GameData }) {
  const t = useT(), { adapter } = data, free = adapter.slots.filter((s) => !s.required)
  const [config, setConfig] = useState<BuildConfig>(() => { const c = decodeBuild(window.location.hash.replace(/^#b=/, '')); return c ? sanitizeConfig(adapter, c) : firstConfig(data) })
  const [goal, setGoal] = useState(adapter.metrics.find((m) => m.objective)!.id), [slots, setSlots] = useState<string[]>(() => free.map((s) => s.id)), [allocate, setAllocate] = useState(false)
  const [owned, setOwned] = useState(() => { try { return localStorage.getItem(key(game)) ?? '' } catch { return '' } }), [limit, setLimit] = useState({ metric: '', kind: 'max', value: '' })
  const [busy, setBusy] = useState(false), [out, setOut] = useState<{ r: OptimizeResult; from: BuildConfig; ms: number; goal: string } | null>(null), [error, setError] = useState(''), worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  const budget = adapter.allocation?.(contextFrom(config, data.index, data.aux)) ?? null
  const { pool, unknown } = useMemo(() => {
    const names = new Map(data.items.map((i) => [i.name.toLowerCase(), i.id])), lines = owned.split('\n').map((l) => l.trim()).filter(Boolean)
    return { pool: lines.flatMap((l) => names.get(l.toLowerCase()) ?? []), unknown: lines.filter((l) => !names.has(l.toLowerCase())) }
  }, [owned, data])
  const stop = () => { worker.current?.terminate(); worker.current = null; setBusy(false) }
  const start = () => {
    stop(); setBusy(true); setError(''); setOut(null); track('optimize', game)
    try { localStorage.setItem(key(game), owned) } catch { /* the list still works for this visit */ }
    const w = new Worker(new URL('./optimizer.worker.ts', import.meta.url), { type: 'module' }), t0 = performance.now(), n = Number(limit.value)
    worker.current = w
    w.onmessage = (e: MessageEvent<{ ok: true; result: OptimizeResult } | { ok: false; error: string }>) => { if (e.data.ok) setOut({ r: e.data.result, from: config, ms: performance.now() - t0, goal }); else setError(e.data.error); stop() }
    w.onerror = () => { setError(t('The search stopped with an error. Try fewer slots.')); stop() }
    w.postMessage({ game, start: config, items: data.items, aux: data.aux, options: { objective: goal, slots, allocate: allocate && !!budget, ...(owned.trim() && { pool }), ...(limit.metric && limit.value !== '' && { limits: [{ metric: limit.metric, [limit.kind]: adapter.metrics.find((m) => m.id === limit.metric)?.format === 'percent' ? n / 100 : n }] }) } } satisfies Job)
  }
  const evalOf = (c: BuildConfig) => evaluateContext(adapter, contextFrom(c, data.index, data.aux)), metric = adapter.metrics.find((m) => m.id === (out?.goal ?? goal))!, after = out && evalOf(out.r.config)
  const groups = [...new Set(free.map((s) => s.group))]
  return <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
    <div className="flex min-w-0 flex-col gap-6">
      <section className="optimization panel flex flex-col gap-4 p-4"><h2>{t('Search settings')}</h2>
        <div><label className="label" htmlFor="goal">{t('Goal')}</label><select id="goal" className="field" value={goal} onChange={(e) => setGoal(e.target.value)}>{adapter.metrics.filter((m) => m.objective).map((m) => <option key={m.id} value={m.id}>{t.any(m.label)}</option>)}</select></div>
        <fieldset><legend className="label">{t('Slots the search may change')}</legend><div className="flex flex-wrap gap-x-5 gap-y-1">{groups.map((g) => { const ids = free.filter((s) => s.group === g).map((s) => s.id), on = ids.every((i) => slots.includes(i)); return <label key={g} className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-4" checked={on} onChange={() => setSlots(on ? slots.filter((s) => !ids.includes(s)) : [...new Set([...slots, ...ids])])} />{t.any(g)}</label> })}
          {adapter.slots.filter((s) => s.required).map((s) => <label key={s.id} className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-4" checked={slots.includes(s.id)} onChange={() => setSlots(slots.includes(s.id) ? slots.filter((x) => x !== s.id) : [...slots, s.id])} />{t.any(s.label)}</label>)}
          {budget && <label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-4" checked={allocate} onChange={(e) => setAllocate(e.target.checked)} />{t('Move attribute points')}</label>}</div></fieldset>
        <fieldset><legend className="label">{t('Limit (optional)')}</legend><div className="grid gap-2 sm:grid-cols-[1fr_8rem_7rem]"><select className="field" aria-label={t('Metric')} value={limit.metric} onChange={(e) => setLimit({ ...limit, metric: e.target.value })}><option value="">{t('No limit')}</option>{adapter.metrics.map((m) => <option key={m.id} value={m.id}>{t.any(m.label)}{m.format === 'percent' ? ' (%)' : ''}</option>)}</select>
          <select className="field" aria-label={t('Limit type')} value={limit.kind} onChange={(e) => setLimit({ ...limit, kind: e.target.value })}><option value="max">{t('At most')}</option><option value="min">{t('At least')}</option></select><input className="field" type="number" step="any" aria-label={t('Limit value')} value={limit.value} onChange={(e) => setLimit({ ...limit, value: e.target.value })} /></div></fieldset>
        <div><label className="label" htmlFor="owned">{t('Only items I own (optional)')}</label><textarea id="owned" className="field min-h-24" value={owned} onChange={(e) => setOwned(e.target.value)} placeholder={t('One item name per line')} aria-describedby="owned-help" /><p id="owned-help" className="muted mt-1 text-sm">{t('Saved in this browser only.')} {pool.length > 0 && t('{n} items recognised.', { n: pool.length })} {unknown.length > 0 && <span className="text-warn">{t('Not recognised: {names}', { names: unknown.slice(0, 4).join(', ') })}</span>}</p></div>
        <div className="flex gap-2"><button type="button" className="btn btn-main" disabled={busy || (!slots.length && !allocate)} onClick={start}>{busy ? t('Searching…') : t('Find the best')}</button>{busy && <button type="button" className="btn" onClick={stop}>{t('Stop')}</button>}</div>
        <p role="alert" className="text-bad">{error}</p>
      </section>
      <section><h2 className="mb-3">{t('Starting build')}</h2><ConfigEditor data={data} config={config} metric={metric} onChange={setConfig} /></section>
    </div>
    <div className="readout flex min-w-0 flex-col gap-5 lg:sticky lg:top-4" aria-live="polite" aria-busy={busy}>
      {!out || !after ? <div className="empty-state"><h2>{busy ? t('Searching…') : t('No search yet')}</h2><p className="muted mt-1 max-w-[60ch]">{t('Choose a goal and what may change, then start the search. It runs on your device, so nothing is uploaded.')}</p></div> : <>
        <section><h2>{t.any(metric.label)}: {fmt(t, out.r.score, metric)}</h2><p className="muted mt-1">{t('{n} combinations checked in {s} s.', { n: t.num(out.r.evaluations, 0), s: t.num(out.ms / 1000, 2) })}</p>
          <div className="mt-3"><Note>{!out.r.feasible ? (out.r.exhaustive ? t('Every combination was checked and none meets these settings. This is the closest one.') : t('The search found no setup that meets these settings. This is the closest one it found.')) : out.r.exhaustive ? t('Every combination was checked. This is the best one under these settings.') : t('This is the best result found, not a proven maximum. The search checks a small part of all combinations.')}</Note></div></section>
        <Issues issues={after.issues} />
        <section><h2 className="mb-2">{t('Changes')}</h2><ul className="panel divide-y">{adapter.slots.filter((s) => out.from.slots[s.id] !== out.r.config.slots[s.id]).map((s) => <li key={s.id} className="flex flex-wrap gap-x-3 px-3 py-2"><span className="muted w-24 text-sm">{t.any(s.label)}</span><span className="min-w-0 flex-1"><span className="muted">{data.index.get(out.from.slots[s.id] ?? '')?.name ?? t('Empty')}</span> → <ChangeItem data={data} id={out.r.config.slots[s.id]} /></span></li>)}
          {adapter.inputs.filter((i) => out.from.inputs[i.id] !== out.r.config.inputs[i.id]).map((i) => <li key={i.id} className="flex gap-3 px-3 py-2 tabular-nums"><span className="muted w-24 text-sm">{t.any(i.label)}</span><span><span className="muted">{String(out.from.inputs[i.id])}</span> → <strong>{String(out.r.config.inputs[i.id])}</strong></span></li>)}
          {encodeBuild(out.from) === encodeBuild(out.r.config) && <li className="px-3 py-2">{t('Your starting build is already the best found.')}</li>}</ul></section>
        <MetricTable goal={metric?.id} game={adapter.slug} now={after.result} base={evalOf(out.from).result} />
        <div className="flex flex-wrap gap-2"><Link className="btn btn-main" href={t.href(`/games/${game}/builder`) + `#b=${encodeBuild(out.r.config)}`}>{t('Open in the builder')}</Link><button type="button" className="btn" onClick={() => setConfig(out.r.config)}>{t('Use as the starting build')}</button></div>
      </>}
    </div>
  </div>
}

function ChangeItem({ data, id }: { data: GameData; id?: string | null }) {
  const t = useT(), item = data.index.get(id ?? '')
  if (!item) return <strong>{t('Empty')}</strong>
  return <Inspect data={data} item={item}>
    <Link className="link mt-1 flex items-center gap-2 font-bold" href={t.href(`/games/${data.adapter.slug}/items/${item.id}`)}>
      <ItemArt data={data} item={item} />{item.name}
    </Link>
  </Inspect>
}

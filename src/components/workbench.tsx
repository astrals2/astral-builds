'use client'
import { Inspect, ItemArt } from './equipment'

import { ArrowCounterClockwise, FloppyDisk, LinkSimple, PushPin } from '@phosphor-icons/react'
import Link from '@/components/link'
import { useEffect, useMemo, useState } from 'react'
import { contributions, marginals } from '@/core/analysis'
import { contextFrom, decodeBuild, defaultConfig, encodeBuild, evaluateContext, sanitizeConfig } from '@/core/engine'
import type { BuildConfig } from '@/core/types'
import type { BuildInput } from '@/modules/builds'
import { saveBuild } from '@/server/actions'
import { ConfigEditor, Issues } from './config-editor'
import { track, useGameData, type GameData } from './game-data'
import { useMe, useT } from './i18n'
import { LineChart } from './line-chart'
import { MetricTable, Working } from './results'
import { Cells, Delta, fmt } from './ui'

export interface SavedBuild { id: string; title: string; summary: string; guide: string; category: string; difficulty: number | null; visibility: string; config: BuildConfig }
interface Props { game: string; version: number; mode: 'builder' | 'simulator'; saved?: SavedBuild | null }

export function LoadGame({ game, version, children }: { game: string; version: number; children: (d: GameData) => React.ReactNode }) {
  const t = useT(), { data, failed, retry } = useGameData(game, version)
  if (failed) return <div className="empty-state"><p className="font-semibold">{t('The game data did not load.')}</p><button type="button" className="btn mt-3" onClick={retry}>{t('Try again')}</button></div>
  if (!data) return <div role="status" className="inventory"><span className="col-span-full muted">{t('Loading game data')}</span>{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton" />)}</div>
  return children(data)
}
export const Workbench = (p: Props) => <LoadGame game={p.game} version={p.version}>{(data) => <Bench {...p} data={data} />}</LoadGame>

const readHash = (data: GameData) => { const c = decodeBuild(window.location.hash.replace(/^#b=/, '')); return c && sanitizeConfig(data.adapter, c) }
export function ShareLink({ path }: { path: () => string }) {
  const t = useT(), [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle'), [url, setUrl] = useState('')
  return <><button type="button" className="btn" onClick={async () => { const u = window.location.origin + path(); setUrl(u); try { await navigator.clipboard.writeText(u); setState('ok') } catch { setState('fail') } }}><LinkSimple size={17} aria-hidden />{t('Copy link')}</button>
    <span role="status" className="text-sm">{state === 'ok' && t('Link copied.')}</span>{state === 'fail' && <input className="field" readOnly aria-label={t('Copy this link')} value={url} onFocus={(e) => e.target.select()} />}</>
}

function Bench({ data, mode, saved, game }: Props & { data: GameData }) {
  const t = useT(), { adapter } = data, objectives = adapter.metrics.filter((m) => m.objective)
  const [start] = useState(() => readHash(data) ?? (saved ? sanitizeConfig(adapter, saved.config) : firstConfig(data)))
  const [config, setConfig] = useState(start), [base, setBase] = useState<BuildConfig | null>(mode === 'simulator' ? start : null), [goal, setGoal] = useState(objectives[0]!.id)
  const metric = adapter.metrics.find((m) => m.id === goal)
  const now = useMemo(() => evaluateContext(adapter, contextFrom(config, data.index, data.aux)), [adapter, config, data])
  const before = useMemo(() => (base ? evaluateContext(adapter, contextFrom(base, data.index, data.aux)).result : null), [adapter, base, data])
  useEffect(() => { window.history.replaceState(window.history.state, '', `#b=${encodeBuild(config)}`) }, [config])
  useEffect(() => { track('simulate', game) }, [game])
  return <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)]">
    <div id="equipment" tabIndex={-1} className="min-w-0"><ConfigEditor data={data} config={config} metric={metric} onChange={setConfig} /></div>
    <div className="phone-actions">
      <button className="btn" type="button" onClick={() => document.getElementById('equipment')?.focus()}>{t('Edit equipment')}</button>
      <button className="btn btn-main" type="button" onClick={() => document.getElementById('numbers')?.focus()}>{t('View results')}{metric && <strong>{fmt(t, now.result.metrics[metric.id], metric)}</strong>}</button>
    </div>
    <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-4">
      <section id="numbers" tabIndex={-1} className="readout" aria-label={t('Results')}>
        <div className="mb-2 flex flex-wrap items-center gap-2"><h2 className="me-auto">{t('Results')}</h2>
          <button type="button" className="btn btn-sm" aria-pressed={!!base} onClick={() => setBase(base ? null : config)}><PushPin size={15} aria-hidden />{base ? t('Stop comparing') : t('Compare from here')}</button>
          {base && <button type="button" className="btn btn-sm" onClick={() => setBase(config)}>{t('Use this as the start')}</button>}
          <button type="button" className="btn btn-sm" onClick={() => setConfig(base ?? start)}><ArrowCounterClockwise size={15} aria-hidden />{t('Undo changes')}</button></div>
        <Issues issues={now.issues} />
        <MetricTable goal={metric?.id} game={adapter.slug} now={now.result} base={before} />
      </section>
      <Insight data={data} config={config} goal={goal} setGoal={setGoal} />
      {mode === 'simulator' && <Sweep data={data} config={config} base={base} goal={goal} />}
      <details><summary className="py-1 font-semibold">{t('Show the working')}</summary><div className="mt-2"><Working game={adapter.slug} result={now.result} /></div></details>
      <div className="panel p-4 text-[0.93rem]"><h3 className="mb-1">{t('What this does not cover')}</h3><ul className="muted list-disc ps-5">{adapter.limitations.map((l) => <li key={l}>{l}</li>)}</ul></div>
      <div className="flex flex-wrap items-center gap-2"><ShareLink path={() => t.href(`/games/${game}/simulator`) + `#b=${encodeBuild(config)}`} /><Link className="btn" href={t.href(`/games/${game}/optimizer`) + `#b=${encodeBuild(config)}`}>{t('Optimise this')}</Link></div>
      {mode === 'builder' && <SaveForm game={game} data={data} config={config} saved={saved} blocked={now.issues.some((i) => i.level === 'error')} />}
    </div>
  </div>
}
/** Start with a real item in each required slot, so results show straight away. */
export function firstConfig({ adapter, items, index, aux }: GameData): BuildConfig {
  let c = defaultConfig(adapter)
  for (const s of adapter.slots) if (s.required) { const ctx = contextFrom(c, index, aux), i = items.find((x) => s.kinds.includes(x.kind) && (adapter.accepts?.(ctx, s, x) ?? true)); if (i) c = { ...c, slots: { ...c.slots, [s.id]: i.id } } }
  return c
}
export function GoalSelect({ data, goal, setGoal }: { data: GameData; goal: string; setGoal: (g: string) => void }) {
  const t = useT()
  return <label className="flex min-w-0 max-w-full items-center gap-2 text-sm"><span className="muted">{t('Goal')}</span><select className="field min-w-0 w-auto max-w-full flex-1" value={goal} onChange={(e) => setGoal(e.target.value)}>{data.adapter.metrics.filter((m) => m.objective).map((m) => <option key={m.id} value={m.id}>{t.any(m.label)}</option>)}</select></label>
}
function Insight({ data, config, goal, setGoal }: { data: GameData; config: BuildConfig; goal: string; setGoal: (g: string) => void }) {
  const t = useT(), c = useMemo(() => contributions(data.adapter, config, data.index, data.aux, goal).filter((x) => Math.abs(x.loss) > 1e-9), [data, config, goal]), m = useMemo(() => marginals(data.adapter, config, data.index, data.aux, goal), [data, config, goal])
  return <section><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2>{t('What matters most')}</h2><GoalSelect data={data} goal={goal} setGoal={setGoal} /></div>
    {c.length + m.length === 0 ? <p className="muted">{t('Nothing here changes this goal yet. Add an item or pick another goal.')}</p> : <div className="flex flex-col gap-4">
      {c.length > 0 && <div className="panel scroll-x"><table className="data"><thead><tr><th>{t('Item')}</th><th className="max-sm:hidden">{t('Lost if you remove it')}</th><th className="num">%</th></tr></thead><tbody>{c.map((x) => <tr key={x.slot}><th scope="row">{data.index.get(x.itemId) ? <Inspect data={data} item={data.index.get(x.itemId)}><Link className="link flex items-center gap-2" href={t.href(`/games/${data.adapter.slug}/items/${x.itemId}`)}><ItemArt data={data} item={data.index.get(x.itemId)!} />{x.name}</Link></Inspect> : x.name}</th><td className="w-2/5 max-sm:hidden"><Cells value={x.loss} /></td><td className="num"><Delta t={t} v={-x.loss} /></td></tr>)}</tbody></table></div>}
      {m.length > 0 && <div className="panel scroll-x"><table className="data"><thead><tr><th>{t('Next points')}</th><th className="num">{t('Gain')}</th></tr></thead><tbody>{m.map((x) => <tr key={x.input}><th scope="row">{t.any(x.label)} +{x.step}</th><td className="num"><Delta t={t} v={x.gain} /></td></tr>)}</tbody></table></div>}
    </div>}
  </section>
}
function Sweep({ data, config, base, goal }: { data: GameData; config: BuildConfig; base: BuildConfig | null; goal: string }) {
  const t = useT(), inputs = data.adapter.inputs.filter((i) => i.type === 'number'), [id, setId] = useState(inputs[0]?.id ?? ''), def = inputs.find((i) => i.id === id), metric = data.adapter.metrics.find((m) => m.id === goal)!
  const series = (() => {
    if (!def) return []
    const lo = def.min ?? 0, hi = def.max ?? Math.max(100, Number(def.default) * 2), step = Math.max(def.step ?? 1, Math.ceil((hi - lo) / 60))
    const xs = Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => lo + i * step)
    const line = (name: string, c: BuildConfig) => ({ name, points: xs.flatMap((x): [number, number][] => { const v = evaluateContext(data.adapter, contextFrom({ ...c, inputs: { ...c.inputs, [def.id]: x } }, data.index, data.aux)).result.metrics[goal]; return v == null ? [] : [[x, v]] }) })
    const all = [line(t('Now'), config)]
    if (base && encodeBuild(base) !== encodeBuild(config)) all.push(line(t('Before'), base))
    return all.every((s) => s.points.length === xs.length) ? all : []
  })()
  const flat = series.every((s) => s.points.every((p) => Math.abs(p[1] - s.points[0]![1]) < 1e-9))
  if (!def) return null
  return <section className="readout"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2>{t('Change one value')}</h2><label className="flex min-w-0 max-w-full items-center gap-2 text-sm"><span className="muted">{t('Value')}</span><select className="field min-w-0 w-auto max-w-full flex-1" value={id} onChange={(e) => setId(e.target.value)}>{inputs.map((i) => <option key={i.id} value={i.id}>{t.any(i.label)}</option>)}</select></label></div>
    {series.length === 0 || flat ? <p className="muted">{t('{input} does not change {metric} in this build.', { input: t.any(def.label), metric: t.any(metric.label) })}</p> : <LineChart series={series} x={t.any(def.label)} y={t.any(metric.label)} format={(n) => fmt(t, n, metric)} title={`${t.any(metric.label)} / ${t.any(def.label)}`} />}
  </section>
}
function SaveForm({ game, data, config, saved, blocked }: { game: string; data: GameData; config: BuildConfig; saved?: SavedBuild | null; blocked: boolean }) {
  const t = useT(), { me } = useMe(), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  if (me && !me.user) return <section className="panel p-4"><h2>{t('Save this build')}</h2><p className="muted mt-1">{t('Sign in to save it. Your link keeps working without an account.')}</p><Link className="btn btn-main mt-3" href={t.href(`/login?next=${encodeURIComponent(t.href(`/games/${game}/builder`))}`)} onClick={() => sessionStorage.setItem('pending-build', window.location.hash)}>{t('Sign in')}</Link></section>
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget), visibility = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'published' ? 'published' : 'draft', get = (k: string) => String(f.get(k) ?? '')
    setBusy(true); setError('')
    const input: BuildInput = { ...(saved && { id: saved.id }), game, title: get('title'), summary: get('summary'), guide: get('guide'), category: get('category'), difficulty: Number(get('difficulty')) || null, visibility, config, note: get('note') }
    const r = await saveBuild(input)
    // A full load: the browser may still hold this page as the draft or the older version.
    if (r.ok) window.location.assign(t.href(`/games/${game}/builds/${r.data.slug}`)); else { setError(t.any(r.error)); setBusy(false) }
  }
  return <form className="panel flex flex-col gap-3 p-4" onSubmit={submit}><h2>{saved ? t('Save a new version') : t('Save this build')}</h2>
    <div><label className="label" htmlFor="title">{t('Title')}</label><input id="title" name="title" className="field" required minLength={3} maxLength={100} defaultValue={saved?.title} /></div>
    <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="category">{t('Category')}</label><select id="category" name="category" className="field" defaultValue={saved?.category}>{data.adapter.categories.map((c) => <option key={c.id} value={c.id}>{t.any(c.label)}</option>)}</select></div>
      <div><label className="label" htmlFor="difficulty">{t('Difficulty to play')}</label><select id="difficulty" name="difficulty" className="field" defaultValue={saved?.difficulty ?? ''}><option value="">{t('Not stated')}</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}</select></div></div>
    <div><label className="label" htmlFor="summary">{t('Summary')}</label><input id="summary" name="summary" className="field" maxLength={300} defaultValue={saved?.summary} /></div>
    <div><label className="label" htmlFor="guide">{t('Guide')}</label><textarea id="guide" name="guide" className="field min-h-36" maxLength={20000} defaultValue={saved?.guide} aria-describedby="guide-help" /><p id="guide-help" className="muted mt-1 text-sm">{t('Explain when to use it, when to avoid it and how to play it. ## makes a heading, - makes a list, **bold**.')}</p></div>
    {saved && <div><label className="label" htmlFor="note">{t('What changed')}</label><input id="note" name="note" className="field" maxLength={200} /></div>}
    {blocked && <p className="muted text-sm">{t('You can save a draft now. Publishing needs the problems above fixed.')}</p>}
    <p role="alert" className="text-bad">{error}</p>
    <div className="flex flex-wrap gap-2"><button className="btn btn-main" value="published" disabled={busy || blocked}>{busy ? t('Saving…') : t('Publish')}</button><button className="btn" value="draft" disabled={busy}><FloppyDisk size={17} aria-hidden />{t('Save draft')}</button></div>
  </form>
}

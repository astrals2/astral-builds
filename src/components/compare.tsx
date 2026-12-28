'use client'
import { Inspect, ItemArt } from './equipment'

import { Plus, X } from '@phosphor-icons/react'
import Link from '@/components/link'
import { useEffect, useMemo, useState } from 'react'
import { contextFrom, evaluateContext, sanitizeConfig } from '@/core/engine'
import type { BuildConfig } from '@/core/types'
import { track, type GameData } from './game-data'
import { useT } from './i18n'
import { METRIC_GROUPS } from './results'
import { Cells, Delta, fmt } from './ui'
import { LoadGame, ShareLink } from './workbench'

export interface Choice { slug: string; title: string; config: BuildConfig }
export const Compare = (p: { game: string; version: number; choices: Choice[]; initial: string[] }) => <LoadGame game={p.game} version={p.version}>{(d) => <Table {...p} data={d} />}</LoadGame>

function Table({ game, choices, initial, data }: { game: string; choices: Choice[]; initial: string[]; data: GameData }) {
  const t = useT(), { adapter } = data, [picked, setPicked] = useState(() => { const ok = [...new Set(initial)].filter((s) => choices.some((c) => c.slug === s)).slice(0, 4); return ok.length ? ok : choices.slice(0, 2).map((c) => c.slug) }), [same, setSame] = useState(true)
  const path = () => t.href(`/games/${game}/compare`) + `?${picked.map((p) => `b=${encodeURIComponent(p)}`).join('&')}`
  useEffect(() => { window.history.replaceState(window.history.state, '', path()) })
  useEffect(() => { track('compare', game) }, [game])
  const cols = useMemo(() => {
    const list = picked.map((s) => choices.find((c) => c.slug === s)!), shared = adapter.inputs.filter((i) => i.group === 'target')
    const first = list[0] && sanitizeConfig(adapter, list[0].config)
    return list.map((c) => { const own = sanitizeConfig(adapter, c.config), config = same && first ? { ...own, inputs: { ...own.inputs, ...Object.fromEntries(shared.map((i) => [i.id, first.inputs[i.id]!])) } } : own; return { ...c, config, ...evaluateContext(adapter, contextFrom(config, data.index, data.aux)) } })
  }, [picked, choices, same, adapter, data]), rest = choices.filter((c) => !picked.includes(c.slug)), hasTarget = adapter.inputs.some((i) => i.group === 'target')
  return <div className="flex flex-col gap-6">
    <div className="filter-bar flex flex-wrap items-center gap-2">{picked.map((s) => { const c = choices.find((x) => x.slug === s)!; return <span key={s} className="tag max-w-full whitespace-normal! wrap-anywhere py-1 ps-2.5 text-[0.93rem]">{c.title}{picked.length > 2 && <button type="button" className="rounded p-1 hover:bg-raised" aria-label={t('Remove {name}', { name: c.title })} onClick={() => setPicked(picked.filter((x) => x !== s))}><X size={14} aria-hidden /></button>}</span> })}
      {picked.length < 4 && rest.length > 0 && <label className="flex items-center gap-1.5"><Plus size={16} aria-hidden /><select className="field w-auto max-w-64" aria-label={t('Add a build')} value="" onChange={(e) => setPicked([...picked, e.target.value])}><option value="">{t('Add a build')}</option>{rest.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}</select></label>}
      <ShareLink path={path} /></div>
    {hasTarget && <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={same} onChange={(e) => setSame(e.target.checked)} />{t('Use the first build’s target for all of them')}</label>}
    <div className="panel scroll-x comparison"><table className="data"><thead><tr><th>{t('Metric')}</th>{cols.map((c) => <th key={c.slug} className="num min-w-36 whitespace-normal!"><Link className="link" href={t.href(`/games/${game}/builds/${c.slug}`)}>{c.title}</Link></th>)}</tr></thead>
      {(Object.keys(METRIC_GROUPS) as (keyof typeof METRIC_GROUPS)[]).map((g) => { const ms = adapter.metrics.filter((m) => m.group === g && cols.some((c) => c.result.metrics[m.id] != null)); return ms.length > 0 && <tbody key={g}><tr><th colSpan={cols.length + 1} scope="rowgroup" className="muted! pt-4! text-sm!">{t(METRIC_GROUPS[g])}</th></tr>{ms.map((m) => { const vals = cols.map((c) => c.result.metrics[m.id] ?? null), known = vals.filter((v): v is number => v != null), top = m.higherIsBetter ? Math.max(...known) : Math.min(...known), tie = known.every((v) => Math.abs(v - known[0]!) < 1e-9)
        return <tr key={m.id}><th scope="row">{t.any(m.label)}</th>{vals.map((v, i) => <td key={i} className="num"><span className="signal" key={v}><span className={v === top && !tie ? 'font-bold' : ''}>{fmt(t, v, m)}</span>{v === top && !tie && <span className="tag ms-1.5">{t('Best')}</span>}{i > 0 && v != null && vals[0] ? <span className="block text-sm"><Delta t={t} v={(v - vals[0]) / Math.abs(vals[0])} better={v > vals[0] === m.higherIsBetter} /></span> : null}{m.objective && m.higherIsBetter && v != null && top > 0 && !tie && <span className="mt-1 ms-auto block w-32"><Cells value={v / top} /></span>}</span></td>)}</tr> })}</tbody> })}</table></div>
    <section><h2 className="mb-2">{t('Equipment')}</h2><div className="panel comparison scroll-x"><table className="data"><thead><tr><th>{t('Slot')}</th>{cols.map((c) => <th key={c.slug}>{c.title}</th>)}</tr></thead><tbody>{adapter.slots.filter((s) => cols.some((c) => c.config.slots[s.id])).map((s) => <tr key={s.id}><th scope="row">{t.any(s.label)}</th>{cols.map((c) => { const id = c.config.slots[s.id], item = id ? data.index.get(id) : undefined; return <td key={c.slug} className="min-w-36">{item ? <Inspect data={data} item={item}><Link className="flex items-center gap-2 link" href={t.href(`/games/${game}/items/${item.id}`)}><ItemArt data={data} item={item} />{item.name}</Link></Inspect> : <span className="muted">{t('Empty')}</span>}</td> })}</tr>)}</tbody></table></div></section>
    <p className="muted max-w-[75ch] text-sm">{t('Differences are measured against the first build. Builds from different games are never compared, because their numbers do not mean the same thing.')}</p>
  </div>
}

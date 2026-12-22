import { describe, expect, it } from 'vitest'
import { compareResults, decodeBuild, encodeBuild, evaluate, sanitizeConfig } from '@/core/engine'
import { optimize } from '@/core/optimizer'
import { diffDatasets } from '@/core/diff'
import { eldenRing } from '@/games/elden-ring'
import { adapters } from '@/games/registry'
import { warframe } from '@/games/warframe'
import { ctx, dataset } from '../helpers'

describe('build links', () => {
  it('round-trips a build', () => {
    const c = ctx(warframe, { weapon: 'soma-prime', 'mod-1': 'serration' }).config
    expect(decodeBuild(encodeBuild(c))).toEqual({ slots: { weapon: 'soma-prime', 'mod-1': 'serration' }, inputs: c.inputs })
  })
  it('returns null for damaged links', () => {
    for (const bad of ['', '%%%', 'bm90IGpzb24', btoa('{"s":5}')]) expect(decodeBuild(bad)).toBeNull()
  })
})

describe('sanitizeConfig', () => {
  it('drops unknown fields and clamps numbers', () => {
    const c = sanitizeConfig(eldenRing, { slots: { weapon: 'uchigatana', evil: 'x' }, inputs: { str: 5000, dex: Number.NaN, __proto__: 1, two_handing: 'yes' } } as never)
    expect(Object.keys(c.slots)).toEqual(eldenRing.slots.map((s) => s.id))
    expect(c.inputs.str).toBe(99)
    expect(Number.isFinite(c.inputs.dex)).toBe(true)
    expect(typeof c.inputs.two_handing).toBe('boolean')
  })
})

describe('compareResults', () => {
  it('reports relative change, and percentage points for percentages', () => {
    const d = compareResults(warframe, { metrics: { burst_dps: 100, crit_chance: 0.2 }, steps: [] }, { metrics: { burst_dps: 112.4, crit_chance: 0.25 }, steps: [] })
    expect(d.find((x) => x.id === 'burst_dps')!.relative).toBeCloseTo(0.124, 9)
    expect(d.find((x) => x.id === 'crit_chance')!.absolute).toBeCloseTo(0.05, 9)
  })
  it('does not divide by zero or unknown', () => {
    const d = compareResults(warframe, { metrics: { burst_dps: 0, hit_damage: null }, steps: [] }, { metrics: { burst_dps: 5, hit_damage: 4 }, steps: [] })
    expect(d.find((x) => x.id === 'burst_dps')!.relative).toBeNull()
    expect(d.find((x) => x.id === 'hit_damage')).toBeUndefined()
  })
})

describe('optimizer', () => {
  const wf = dataset('warframe')
  it('proves the best single mod by checking all of them', () => {
    const start = ctx(warframe, { weapon: 'soma-prime' }).config
    const r = optimize(warframe, start, wf.items, wf.aux, { objective: 'burst_dps', slots: ['mod-1'] })
    expect(r.exhaustive).toBe(true)
    const best = Math.max(...wf.items.filter((i) => i.kind === 'mod').map((m) => {
      const e = evaluate(warframe, { ...start, slots: { ...start.slots, 'mod-1': m.id } }, wf.items, wf.aux)
      return e.issues.some((i) => i.level === 'error') ? 0 : e.result.metrics.burst_dps!
    }))
    expect(r.score).toBeCloseTo(best, 9)
  })
  it('never returns an invalid build, and is reproducible', () => {
    const start = ctx(warframe, { weapon: 'soma-prime' }).config
    const opts = { objective: 'sustained_dps', slots: ['mod-1', 'mod-2', 'mod-3', 'mod-4', 'mod-5', 'mod-6', 'mod-7', 'mod-8'] }
    const a = optimize(warframe, start, wf.items, wf.aux, opts), b = optimize(warframe, start, wf.items, wf.aux, opts)
    expect(a.config).toEqual(b.config)
    expect(a.exhaustive).toBe(false)
    expect(evaluate(warframe, a.config, wf.items, wf.aux).issues.filter((i) => i.level === 'error')).toEqual([])
    expect(a.score!).toBeGreaterThan(a.initialScore! * 10)
  })
  it('only uses owned items when a pool is given', () => {
    const start = ctx(warframe, { weapon: 'soma-prime' }).config
    const r = optimize(warframe, start, wf.items, wf.aux, { objective: 'burst_dps', slots: ['mod-1', 'mod-2'], pool: ['serration', 'hellfire'] })
    expect([r.config.slots['mod-1'], r.config.slots['mod-2']].sort()).toEqual(['hellfire', 'serration'])
  })
  it('respects locked metrics limits', () => {
    const start = ctx(warframe, { weapon: 'soma-prime' }).config
    const r = optimize(warframe, start, wf.items, wf.aux, { objective: 'burst_dps', slots: ['mod-1'], limits: [{ metric: 'drain', max: 10 }] })
    expect(evaluate(warframe, r.config, wf.items, wf.aux).result.metrics.drain!).toBeLessThanOrEqual(10)
  })
  it('says so when nothing meets the limit', () => {
    const start = ctx(warframe, { weapon: 'soma-prime' }).config
    const r = optimize(warframe, start, wf.items, wf.aux, { objective: 'burst_dps', slots: ['mod-1'], limits: [{ metric: 'burst_dps', min: 1e12 }] })
    expect(r).toMatchObject({ exhaustive: true, feasible: false })
    expect(optimize(warframe, start, wf.items, wf.aux, { objective: 'burst_dps', slots: ['mod-1'] }).feasible).toBe(true)
  })
  it('drops items the player does not own from the slots it may change', () => {
    const start = ctx(warframe, { weapon: 'soma-prime', 'mod-1': 'serration', 'mod-2': 'point-strike' }).config
    const r = optimize(warframe, start, wf.items, wf.aux, { objective: 'burst_dps', slots: ['weapon', 'mod-1', 'mod-2'], pool: ['split-chamber'] })
    expect(Object.values(r.config.slots).filter(Boolean).sort()).toEqual(['soma-prime', 'split-chamber'])
  })
  it('redistributes attribute points without creating any', () => {
    const er = dataset('elden-ring')
    const start = ctx(eldenRing, { weapon: 'uchigatana' }, { class: 'Samurai', str: 40, dex: 15, int: 20, fai: 8, arc: 8, affinity: 'Keen', upgrade: 25 }).config
    const r = optimize(eldenRing, start, er.items, er.aux, { objective: 'ar_total', slots: [], allocate: true })
    const sum = (c: typeof start) => ['str', 'dex', 'int', 'fai', 'arc'].reduce((n, k) => n + Number(c.inputs[k]), 0)
    expect(sum(r.config)).toBe(sum(start))
    expect(r.score!).toBeGreaterThan(r.initialScore!)
    expect(Number(r.config.inputs.dex)).toBeGreaterThan(40)
  })
})

describe('diffDatasets', () => {
  it('reports an item that moved to another kind or got another name', () => {
    const base = { id: 'a', kind: 'head', name: 'A', stats: {}, effects: [], tags: [] }
    expect(diffDatasets({ items: [base] }, { items: [{ ...base, kind: 'legs', name: 'B' }] }).changed[0]!.fields.map((f) => f.field)).toEqual(['kind', 'name'])
  })
  const item = (id: string, raw: number) => ({ id, kind: 'weapon', name: id, stats: { raw }, effects: [], tags: [] })
  it('finds added, removed and changed items', () => {
    const d = diffDatasets({ items: [item('a', 1), item('b', 1)] }, { items: [item('b', 2), item('c', 1)] })
    expect(d.added).toEqual(['c']); expect(d.removed).toEqual(['a'])
    expect(d.changed).toEqual([{ id: 'b', name: 'b', fields: [{ field: 'stats.raw', before: 1, after: 2 }] }])
  })
})

describe('search under a weight cap', () => {
  it.each([[5, 'physical'], [10, 'physical'], [15, 'poison'], [25, 'poise'], [30, 'magic']])('comes close to the exact best for %d weight and %s', (max, stat) => {
    const d = dataset('dark-souls'), adapter = adapters['dark-souls']!, slots = adapter.slots.map((s) => s.id), size = max * 10
    // Every total is a sum over the pieces, so a table over the weight gives the exact answer.
    let table = Array<number>(size + 1).fill(0)
    for (const s of slots) { const before = table, list = d.items.filter((i) => i.kind === s); table = before.map((none, w) => list.reduce((n, i) => { const rest = before[w - Math.round(i.stats.weight! * 10)]; return rest === undefined ? n : Math.max(n, rest + i.stats[stat]!) }, none)) }
    const r = optimize(adapter, { slots: {}, inputs: {} }, d.items, d.aux, { objective: stat, slots, limits: [{ metric: 'weight', max }] })
    expect(r.feasible).toBe(true); expect(r.score!).toBeGreaterThanOrEqual(table[size]! * 0.97)
  })
})

import { describe, expect, it } from 'vitest'
import { completeBuild } from '@/core/complete'
import type { BuildConfig, GameAdapter, GameItem } from '@/core/types'

const item = (id: string, stats: Record<string, number>): GameItem => ({ id, kind: 'piece', name: id.toUpperCase(), stats, effects: [], tags: [] })
const metric = (id: string) => ({ id, label: id, format: 'number' as const, group: 'offence' as const, higherIsBetter: true, provenance: 'calculated' as const, objective: true })
/** Attack counts always, `rage` only with the condition on. The same piece cannot be used twice. */
const toy: GameAdapter = {
  slug: 'toy', adapterVersion: '1', slots: ['a', 'b', 'c'].map((id) => ({ id, label: id, kinds: ['piece'], group: 'g' })),
  inputs: [{ id: 'angry', label: 'Angry', group: 'conditions', type: 'boolean', default: false }], metrics: [metric('attack'), metric('defence')], formulas: [], categories: [], kinds: { piece: 'Pieces' }, statLabels: {}, limitations: [],
  accepts: (ctx, slot, i) => !Object.entries(ctx.equipped).some(([s, x]) => s !== slot.id && x.id === i.id),
  validate: (ctx) => { const ids = Object.values(ctx.equipped).map((i) => i.id); return new Set(ids).size < ids.length ? [{ level: 'error', message: 'twice' }] : [] },
  calculate(ctx) {
    const sum = (k: string) => Object.values(ctx.equipped).reduce((n, i) => n + (i.stats[k] ?? 0), 0)
    return { metrics: { attack: 10 + sum('attack') + (ctx.config.inputs.angry === true ? sum('rage') : 0), defence: sum('defence') }, steps: [] }
  },
}
const start = (a: string | null = null): BuildConfig => ({ slots: { a, b: null, c: null }, inputs: { angry: false } })
const stages = [{ objective: 'attack', inputs: { angry: true }, slots: ['a', 'b', 'c'], why: 'best case' }, { objective: 'defence', slots: ['a', 'b', 'c'], why: 'defence' }]
const run = (items: GameItem[], a: string | null = null) => completeBuild(toy, start(a), items, {}, { keep: 'attack', slots: ['a', 'b', 'c'], stages, last: 'by name' })

describe('completeBuild', () => {
  const sword = item('sword', { attack: 5 }), fury = item('fury', { rage: 3 }), plate = item('plate', { defence: 9 }), cloth = item('cloth', { defence: 2 }), charm = item('charm', {}), curse = item('aaa-curse', { attack: -4, defence: 50 })
  it('fills in the order of the stages and says why', () => {
    const r = run([sword, fury, plate, cloth], 'sword')
    expect(r.config.slots).toEqual({ a: 'sword', b: 'fury', c: 'plate' })
    expect(r.reasons).toEqual({ b: 'best case', c: 'defence' })
  })
  it('never takes an item that lowers the metric being kept', () => {
    expect(Object.values(run([sword, curse, cloth], 'sword').config.slots)).not.toContain('aaa-curse')
  })
  it('labels a pick no number supports, and takes the first by name', () => {
    const r = run([sword, item('zinc', {}), charm], 'sword')
    expect(r.config.slots).toEqual({ a: 'sword', b: 'charm', c: 'zinc' })
    expect(r.reasons).toEqual({ b: 'by name', c: 'by name' })
  })
  it('keeps an item that makes room for the others under the limit of a stage', () => {
    const game: GameAdapter = { ...toy, metrics: [...toy.metrics, { ...metric('weight'), higherIsBetter: false, objective: false }], calculate(ctx) { const r = toy.calculate(ctx); return { ...r, metrics: { ...r.metrics, weight: Object.values(ctx.equipped).reduce((n, i) => n + (i.stats.weight ?? 0), 0) } } } }
    const r = completeBuild(game, start('sword'), [sword, item('anvil', { defence: 9, weight: 5 }), item('balloon', { weight: -2 })], {}, { keep: 'attack', slots: [], last: 'by name', stages: [{ objective: 'defence', slots: ['b', 'c'], limits: [{ metric: 'weight', max: 3 }], why: 'defence' }] })
    expect(Object.values(r.config.slots).sort()).toEqual(['anvil', 'balloon', 'sword'])
  })
  it('leaves the conditions and what was already chosen alone', () => {
    const r = run([sword, fury, plate], 'sword')
    expect(r.config.inputs).toEqual({ angry: false })
    expect(r.config.slots.a).toBe('sword')
  })
  it('leaves a slot empty when nothing legal is left', () => {
    expect(run([sword, plate], 'sword').config.slots).toEqual({ a: 'sword', b: 'plate', c: null })
  })
})

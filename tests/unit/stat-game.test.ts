import { describe, expect, it } from 'vitest'
import { buildContext, defaultConfig, evaluateContext } from '@/core/engine'
import type { GameItem } from '@/core/types'
import { statGame } from '@/games/shared/stat-game'

const item = (id: string, kind: string, stats: Record<string, number>, data: Record<string, unknown> = {}): GameItem => ({ id, kind, name: id, stats, effects: [], tags: [], data })
const items = [
  item('mage', 'class', { power: 10 }), item('fighter', 'class', { power: 5 }),
  item('hat', 'hat', { power: 4, health: 20 }, { set: 'a' }), item('robe', 'body', { power: 6 }, { set: 'a', classes: ['mage'] }), item('mail', 'body', { health: 90 }, { classes: ['fighter'] }),
  item('ring', 'ring', { power: 3 }, { unique: 'ring' }), item('band', 'ring', { power: 2 }),
]
const aux = { sets: { a: { name: 'Set A', bonuses: { 2: { power: 7 } } } } }
const game = statGame({
  slug: 'demo', adapterVersion: '1.0.0', limitations: [], categories: [], kinds: { class: 'Class', hat: 'Hats', body: 'Bodies', ring: 'Rings' }, sourceUrl: 'https://example.test/',
  slots: [{ id: 'class', label: 'Class', kinds: ['class'], group: 'Class', required: true }, { id: 'hat', label: 'Hat', kinds: ['hat'], group: 'Gear' }, { id: 'body', label: 'Body', kinds: ['body'], group: 'Gear' }, { id: 'ring-1', label: 'Ring 1', kinds: ['ring'], group: 'Gear' }, { id: 'ring-2', label: 'Ring 2', kinds: ['ring'], group: 'Gear' }],
  stats: [{ id: 'power', label: 'Power', group: 'offence' }, { id: 'health', label: 'Health', group: 'defence' }],
  metrics: [{ id: 'hit', label: 'Hit', format: 'number', group: 'offence', higherIsBetter: true, provenance: 'calculated', objective: true }],
  derive: (t) => ({ hit: t.power! * 2 }),
})
const run = (slots: Record<string, string>) => { const b = defaultConfig(game); return evaluateContext(game, buildContext({ ...b, slots: { ...b.slots, ...slots } }, items, aux)) }

describe('statGame', () => {
  it('adds up items and the bonus of a completed set', () => {
    const r = run({ class: 'mage', hat: 'hat', body: 'robe' })
    expect(r.issues).toEqual([]); expect(r.result.metrics).toMatchObject({ power: 27, health: 20, hit: 54 })
  })
  it('refuses an item of another class, a repeated unique item, and says so', () => {
    expect(run({ class: 'mage', body: 'mail' }).issues.map((i) => i.slot)).toEqual(['body'])
    expect(run({ class: 'mage', 'ring-1': 'ring', 'ring-2': 'ring' }).issues.map((i) => i.slot)).toEqual(['ring-2'])
    expect(run({ class: 'mage', 'ring-1': 'band', 'ring-2': 'band' }).issues).toEqual([])
  })
  it('lets items share a limit with several others', () => {
    const many = [...items, item('x', 'ring', {}, { unique: ['x', 'lifeline'] }), item('y', 'ring', {}, { unique: ['y', 'lifeline'] })], b = defaultConfig(game)
    expect(evaluateContext(game, buildContext({ ...b, slots: { ...b.slots, class: 'mage', 'ring-1': 'x', 'ring-2': 'y' } }, many, aux)).issues.map((i) => i.slot)).toEqual(['ring-2'])
  })
  it('counts items whose text mentions the chosen focus', () => {
    const g = statGame({ slug: 'demo', adapterVersion: '1.0.0', limitations: [], categories: [], kinds: { ring: 'Rings' }, sourceUrl: 'https://example.test/', slots: [{ id: 'ring', label: 'Ring', kinds: ['ring'], group: 'Gear' }], stats: [], focus: { fire: { label: 'Fire', match: /fire/i } } })
    const ring = { ...item('r', 'ring', {}), effects: ['Adds Fire damage'] }, b = defaultConfig(g)
    const at = (focus: string) => evaluateContext(g, buildContext({ slots: { ring: 'r' }, inputs: { ...b.inputs, focus } }, [ring], {})).result.metrics.focus_matches
    expect([at('none'), at('fire')]).toEqual([0, 1])
  })
  it('offers only what the rules allow', () => {
    const b = defaultConfig(game), ctx = buildContext({ ...b, slots: { ...b.slots, class: 'fighter', 'ring-1': 'ring' } }, items, aux), slot = (id: string) => game.slots.find((s) => s.id === id)!
    expect(items.filter((i) => i.kind === 'body' && game.accepts!(ctx, slot('body'), i)).map((i) => i.id)).toEqual(['mail'])
    expect(items.filter((i) => i.kind === 'ring' && game.accepts!(ctx, slot('ring-2'), i)).map((i) => i.id)).toEqual(['band'])
    expect(game.accepts!(ctx, slot('ring-1'), items[5]!)).toBe(true)
  })
})

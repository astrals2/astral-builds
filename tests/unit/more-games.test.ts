import { describe, expect, it } from 'vitest'
import { evaluateContext } from '@/core/engine'
import type { InputValue } from '@/core/types'
import { getAdapter } from '@/games/registry'
import { ctx, dataset } from '../helpers'

const run = (slug: string, slots: Record<string, string>, inputs: Record<string, InputValue> = {}) => evaluateContext(getAdapter(slug)!, ctx(getAdapter(slug)!, slots, inputs))
const errors = (r: ReturnType<typeof run>) => r.issues.filter((i) => i.level === 'error').map((i) => i.slot)

describe('League of Legends', () => {
  const lol = (slots: Record<string, string>, inputs = {}) => run('league-of-legends', slots, inputs)
  it('adds an item to the champion at level 1', () => {
    const jinx = dataset('league-of-legends').items.find((i) => i.id === 'jinx')!.stats, tri = dataset('league-of-legends').items.find((i) => i.id === 'trinity-force')!.stats
    const m = lol({ champion: 'jinx', 'item-1': 'trinity-force' }, { level: 1, target_armor: 100 }).result.metrics
    expect(m.ad).toBe(jinx.attackdamage! + tri.ad!); expect(m.health).toBe(jinx.hp! + tri.health!)
    // No critical chance: AD x base speed x (1 + 30%) x 100 / 200.
    expect(m.attack_dps).toBeCloseTo(m.ad! * jinx.attackspeed! * (1 + tri.attack_speed! / 100) * 0.5, 6)
  })
  it('allows one item for each shared passive and each kind of penetration', () => {
    expect(errors(lol({ 'item-1': 'trinity-force', 'item-2': 'lich-bane' }))).toEqual(['item-2'])
    expect(errors(lol({ 'item-1': 'mortal-reminder', 'item-2': 'lord-dominiks-regards' }))).toEqual(['item-2'])
    expect(errors(lol({ 'item-1': 'void-staff', 'item-2': 'cryptbloom' }))).toEqual(['item-2'])
    expect(errors(lol({ 'item-1': 'mortal-reminder', 'item-2': 'morellonomicon' }))).toEqual([])
  })
  it('only has items sold on the main map', () => expect(dataset('league-of-legends').items.filter((i) => ['Gambler’s Blade', "Gambler's Blade", 'Demon King\'s Crown'].includes(i.name))).toEqual([]))
  it('keeps secondary runes on another path and another row', () => {
    const r = { keystone: 'electrocute', 'rune-1': 'cheap-shot' }
    expect(errors(lol({ ...r, 'second-rune-1': 'sudden-impact' }))).not.toEqual([])
    expect(errors(lol({ ...r, 'second-rune-1': 'manaflow-band', 'second-rune-2': 'scorch' }))).toEqual([])
  })
})

describe('Dota 2', () => {
  it('turns attributes into health, armour and damage', () => {
    const h = dataset('dota-2').items.find((i) => i.id === 'anti-mage')!.stats, m = run('dota-2', { hero: 'anti-mage' }, { level: 1, target_armor: 0 }).result.metrics
    expect(m.health).toBe(h.base_health! + 22 * h.base_str!); expect(m.armor).toBeCloseTo(h.base_armor! + h.base_agi! / 6, 9)
    expect(m.attack_dps).toBeCloseTo((((h.base_attack_min! + h.base_attack_max!) / 2 + h.base_agi!) * (h.attack_speed! + h.base_agi!)) / 100 / h.attack_time!, 6)
  })
  it('allows one pair of boots and leaves out removed items', () => {
    expect(errors(run('dota-2', { hero: 'axe', 'item-1': 'phase-boots', 'item-2': 'power-treads' }))).toEqual(['item-2'])
    expect(dataset('dota-2').items.filter((i) => ['Wraith Pact', 'Necronomicon', 'Helm of the Overlord', 'Trident'].includes(i.name))).toEqual([])
  })
})

describe('Mobile Legends', () => {
  it('counts penetration that is written in a unique passive', () => {
    const roar = dataset('mobile-legends-bang-bang').items.find((i) => i.id === 'malefic-roar')!
    expect(roar.stats.physical_pen_pct).toBe(30)
    const m = run('mobile-legends-bang-bang', { hero: 'saber', 'item-1': 'malefic-roar' }, { target_defence: 100 }).result.metrics
    expect(m.physical_power).toBeCloseTo((roar.stats.physical_attack! * 120) / (120 + 70), 6)
  })
  it('refuses the same piece twice', () => expect(errors(run('mobile-legends-bang-bang', { 'item-1': 'malefic-roar', 'item-2': 'malefic-roar' }))).toEqual(['item-2']))
  it('has no placeholder heroes', () => expect(dataset('mobile-legends-bang-bang').items.filter((i) => /^(none|null)$/i.test(i.name))).toEqual([]))
})

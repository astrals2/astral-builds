import { describe, expect, it } from 'vitest'
import { facetsOf, facetValue, isHub, listing, slugOf, subjectSlots, worthIndexing } from '@/core/browse'
import type { GameItem } from '@/core/types'
import { adapters, getAdapter } from '@/games/registry'
import { publishedBuilds } from '../helpers'

const item = (o: Partial<GameItem>): GameItem => ({ id: 'x', kind: 'mod', name: 'X', stats: {}, effects: [], tags: [], ...o })

describe('ways to browse builds', () => {
  it('offers the class and subclass of a game whose class is a setting', () => {
    const f = facetsOf(getAdapter('destiny-2')!)
    expect(f.map((x) => x.id)).toEqual(['category', 'class', 'subclass'])
    expect(f[1]!.values).toContainEqual({ value: 'Hunter', slug: 'hunter', label: 'Hunter' })
  })
  it('leaves out the values that mean no choice', () => {
    expect(facetsOf(getAdapter('wakfu')!).find((f) => f.id === 'class')!.values.map((v) => v.slug)).not.toContain('any')
  })
  it('finds a value by its address and nothing else', () => {
    const a = getAdapter('destiny-2')!
    expect(facetValue(a, 'class', 'hunter')?.value.value).toBe('Hunter')
    expect(facetValue(a, 'class', 'paladin')).toBeNull()
    expect(facetValue(a, 'toString', 'hunter')).toBeNull()
  })
  it('gives every value of every game its own address', () => {
    for (const a of Object.values(adapters)) for (const f of facetsOf(a)) {
      expect(new Set(f.values.map((v) => v.slug)).size, `${a.slug} ${f.id}`).toBe(f.values.length)
      for (const v of f.values) expect(v.slug, `${a.slug} ${f.id}`).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    }
  })
  it('takes what a build is about from its required slots', () => {
    expect(subjectSlots(getAdapter('pokemon-scarlet-violet')!).map((s) => s.id)).toEqual(['pokemon'])
  })
  it('lets every published build be reached from a value or an item', () => {
    const lost = publishedBuilds().filter((b) => { const a = getAdapter(b.game)!; return !a.categories.length && !subjectSlots(a).some((s) => b.config.slots[s.id]) })
    expect(lost).toEqual([])
  })
})
describe('which pages deserve the index', () => {
  it('needs two builds, and a real part of the game', () => {
    expect([isHub(1, 10), isHub(2, 10), isHub(9, 10), isHub(10, 10), isHub(0, 0)]).toEqual([false, true, true, false, false])
  })
  it('wants an item to have something to read or a build that uses it', () => {
    expect(worthIndexing(item({ stats: { a: 1, b: 2, c: 3, d: 4, e: 5 } }), 0)).toBe(false)
    expect(worthIndexing(item({}), 1)).toBe(true)
    expect(worthIndexing(item({ effects: ['Reloads the weapon and gives twenty percent more damage for ten seconds.'] }), 0)).toBe(true)
    expect(worthIndexing(item({ effects: ['Attack +1'] }), 0)).toBe(false)
  })
})
describe('the address of a list', () => {
  const FILTERS = ['q', 'category']
  it('is clean on the first page and ignores what trackers add', () => {
    expect(listing({}, FILTERS)).toEqual({ page: 1, filtered: false, query: '' })
    expect(listing({ utm_source: 'x', fbclid: 'y', page: '1' }, FILTERS)).toEqual({ page: 1, filtered: false, query: '' })
  })
  it('gives later pages their own address, and marks filters', () => {
    expect(listing({ page: '3' }, FILTERS)).toEqual({ page: 3, filtered: false, query: '?page=3' })
    expect(listing({ q: 'a', page: '3' }, FILTERS).filtered).toBe(true)
    expect(listing({ q: '' }, FILTERS).filtered).toBe(false)
  })
})
it('slugs drop accents and symbols', () => { expect(slugOf("Sorceress: Fire & Ice’s Pokémon")).toBe('sorceress-fire-ice-s-pokemon') })

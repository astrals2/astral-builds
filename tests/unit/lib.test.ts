import { describe, expect, it } from 'vitest'
import { alternatives } from '@/core/analysis'
import { indexItems } from '@/core/engine'
import { rankTiers } from '@/core/tiers'
import { getAdapter } from '@/games/registry'
import { tierSpecs } from '@/games/tier-specs'
import { localePath, splitLocale, translate } from '@/lib/i18n'
import { parseMarkdown } from '@/lib/markdown'
import { safeNext } from '@/lib/url'
import { publishedBuilds } from '../helpers'

const builds = publishedBuilds()
import { dataset } from '../helpers'

describe('languages', () => {
  it('keeps English unprefixed', () => {
    expect(localePath('en', '/games')).toBe('/games')
    expect(localePath('pt-br', '/games')).toBe('/pt-br/games')
    expect(localePath('es', '/')).toBe('/es')
  })
  it('splits a path into language and rest', () => {
    expect(splitLocale('/es/games')).toEqual(['es', '/games'])
    expect(splitLocale('/pt-br')).toEqual(['pt-br', '/'])
    expect(splitLocale('/essays')).toEqual(['en', '/essays'])
  })
  it('fills in variables and falls back to English', () => {
    expect(translate('pt-br', '{n} builds', { n: 3 })).toBe('3 builds')
    expect(translate('es', 'Not in the table')).toBe('Not in the table')
  })
})
describe('safeNext', () => {
  it.each(['//evil.example', 'https://evil.example', '/\\evil.example', 'javascript:alert(1)', '', '/\t/evil.example'])('refuses %j', (v) => expect(safeNext(v)).toBe('/'))
  it('keeps local paths', () => expect(safeNext('/games/warframe?x=1')).toBe('/games/warframe?x=1'))
})
describe('markdown', () => {
  it('reads headings, lists and paragraphs', () => expect(parseMarkdown('## A\ntext\nmore\n\n- one\n- two').map((b) => b.type)).toEqual(['h2', 'p', 'ul']))
  it('only links to http addresses', () => {
    const inline = (s: string) => { const b = parseMarkdown(s)[0]!; return b.type === 'ul' ? [] : b.inline }
    expect(inline('[x](javascript:alert(1))').some((i) => i.type === 'link')).toBe(false)
    expect(inline('[x](https://a.example/b)')).toContainEqual({ type: 'link', text: 'x', href: 'https://a.example/b' })
  })
})
describe('alternatives', () => {
  it('ranks other valid items for a slot by what they cost', () => {
    const b = builds.find((x) => x.slug === 'soma-prime-sustained-damage')!, d = dataset('warframe'), a = getAdapter('warframe')!
    const alt = alternatives(a, b.config as never, d.items, indexItems(d.items), d.aux, 'sustained_dps')
    const first = alt['mod-1']!
    expect(first.length).toBe(3)
    expect(first[0]!.change).toBeGreaterThanOrEqual(first[1]!.change)
    expect(first.every((x) => x.change <= 1e-9 && x.itemId !== b.config.slots['mod-1' as never])).toBe(true)
  })
})
it('only suggests replacements of the same type for the main item', () => {
  const b = builds.find((x) => x.game === 'monster-hunter-world' && x.slug === 'great-sword-weak-point')!, d = dataset(b.game), index = indexItems(d.items)
  for (const x of alternatives(getAdapter(b.game)!, b.config as never, d.items, index, d.aux, 'efr').weapon!) expect(index.get(x.itemId)!.type).toBe('Great Sword')
})
describe('tiers', () => {
  it('splits by rank and keeps ties together', () => {
    const r = rankTiers(Array.from({ length: 100 }, (_, i) => ({ id: String(i), value: i < 90 ? i : 1000 })))
    expect(r.filter((x) => x.value === 1000).every((x) => x.tier === 'S')).toBe(true)
    expect(r[r.length - 1]!.tier).toBe('D')
  })
  it.each(Object.keys(tierSpecs))('%s lists produce finite scores', (game) => {
    for (const s of tierSpecs[game]!) {
      const rows = s.rows(dataset(game).items, dataset(game).aux)
      expect(rows.length, s.id).toBeGreaterThan(10)
      expect(rows.every((r) => Number.isFinite(r.value))).toBe(true)
    }
  })
})

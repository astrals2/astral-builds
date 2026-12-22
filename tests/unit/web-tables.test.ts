import { describe, expect, it } from 'vitest'
import { distinct } from '../../scripts/builds/distinct'
import { pageRow, tableRows } from '../../scripts/ingest/html'
import { allows } from '../../scripts/ingest/robots'
import { enough, recipeItems } from '../../scripts/ingest/sources/recipe'
import type { Recipe } from '../../src/games/recipe'

const html = `<div class="mw-heading"><h2>Swords</h2></div><table><tr><th rowspan="2">Name</th><th>Atk.</th><th>Weight</th></tr><tr><th>pts</th><th>kg</th></tr>
<tr><td><a href="#">Iron &amp; Oak</a><script>x</script></td><td>+1,200</td><td rowspan="2">3.5</td></tr>
<tr><td>Rapier</td><td>%</td></tr></table><table><tr><th>Patch</th></tr><tr><td>1.0</td></tr></table>`

describe('numbers read from web pages', () => {
  it('takes each number from the column with that heading, across merged cells', () => {
    expect(tableRows(html, 'https://e.org/a', ['Name', 'Atk.'])).toEqual([
      { Name: 'Iron & Oak', 'Atk.': '+1,200', Weight: '3.5', section: 'Swords', page: 'https://e.org/a' },
      { Name: 'Rapier', 'Atk.': '%', Weight: '3.5', section: 'Swords', page: 'https://e.org/a' },
    ])
  })
  it('refuses a page without the columns the recipe names', () => {
    expect(() => tableRows(html, 'https://e.org/a', ['Name', 'Damage'])).toThrow(/Damage/)
  })
  it('reads the label and value pairs of a page about one item', () => {
    expect(pageRow('<h1>Axe</h1><table><tr><th>Damage</th><td>40</td></tr></table><dl><dt>Range</dt><dd>2</dd></dl>', 'https://e.org/b')).toEqual({ name: 'Axe', Damage: '40', Range: '2', page: 'https://e.org/b' })
  })
  it('keeps only plain numbers, and the page each item came from', () => {
    const table = { kind: 'w', label: 'W', url: 'https://e.org/a', format: 'html', id: 'Name', name: 'Name', stats: { atk: 'Atk.', weight: 'Weight' } } as Recipe['tables'][number]
    const recipe = { slug: 'x', name: 'X', section: 's', source: { url: 'https://e.org' }, stats: { atk: 'Attack', weight: 'Weight' }, tables: [table], slots: [{ id: 'w', label: 'W', kind: 'w' }], limitations: [] } as unknown as Recipe
    const items = recipeItems(recipe, [tableRows(html, 'https://e.org/a', ['Name', 'Atk.'])])
    expect(items.map((i) => [i.stats, i.sourceUrl])).toEqual([[{ atk: 1200, weight: 3.5 }, 'https://e.org/a'], [{ weight: 3.5 }, 'https://e.org/a']])
    expect(() => enough(recipe, items)).toThrow(/at least/)
  })
})

describe('tables split by item type', () => {
  it('lets the recipe name the types and mark each table with one of them', () => {
    const recipe = { slug: 'x', name: 'X', section: 's', source: { url: 'https://e.org' }, stats: { atk: 'Attack' }, subject: 'type', slots: [], limitations: [], tables: [
      { kind: 'type', label: 'Types', url: [], format: 'json', id: 'name', name: 'name', stats: {}, rows: [{ name: 'Sword' }] },
      { kind: 'weapon', label: 'Weapons', url: 'u', format: 'csv', id: 'name', name: 'name', stats: { atk: 'atk' }, set: { type: 'Sword' }, classes: 'type' },
    ] } as unknown as Recipe
    const items = recipeItems(recipe, [recipe.tables[0]!.rows!, [{ name: 'Blade', atk: '3' }]])
    expect(items[1]).toMatchObject({ name: 'Blade', data: { classes: ['type-sword'] } })
  })
})

describe('redundant builds', () => {
  it('keeps the first of the builds that equip the same things', () => {
    const build = (slug: string, slots: Record<string, string>) => ({ slug, config: { slots, inputs: {} } })
    expect(distinct([build('a', { weapon: 'x', 'ring-1': 'g', 'ring-2': 's' }), build('b', { 'ring-1': 's', 'ring-2': 'g', weapon: 'x' }), build('c', { weapon: 'y' })]).map((b) => b.slug)).toEqual(['a', 'c'])
  })
})

describe('robots.txt', () => {
  it('obeys the rules for everyone and those that name Claude', () => {
    expect(allows('User-agent: *\nDisallow: /private\nAllow: /private/ok', '/wiki')).toBe(true)
    expect(allows('User-agent: *\nDisallow: /private\nAllow: /private/ok', '/private/x')).toBe(false)
    expect(allows('User-agent: *\nDisallow: /private\nAllow: /private/ok', '/private/ok')).toBe(true)
    expect(allows('User-agent: *\nDisallow:\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /', '/wiki')).toBe(false)
    expect(allows('User-agent: GPTBot\nDisallow: /', '/wiki')).toBe(true)
    expect(allows('User-agent: *\nDisallow: /*?action=\nDisallow: /a$', '/w?action=raw')).toBe(false)
  })
})

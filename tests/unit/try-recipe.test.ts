import { describe, expect, it } from 'vitest'
import { review, tryRecipe } from '../../scripts/expansion/review'
import { assertNoTypedNumbers } from '../../scripts/ingest/typed'
import type { Recipe } from '../../src/games/recipe'

const page = (rows: string) => `<table><tr><th>Name</th><th>Atk</th></tr>${rows}</table>`
const recipe = { slug: 'demo', name: 'Demo', section: 'RPGs', source: { name: 'n', url: 'https://e.org', licence: 'CC BY 4.0', reliability: 'medium', notes: '' }, stats: { attack: 'Attack' },
  tables: [{ kind: 'w', label: 'Weapons', url: 'https://e.org/w', format: 'html', id: 'Name', name: 'Name', stats: { attack: 'Atk' } }], slots: [{ id: 'w', label: 'Weapon', kind: 'w' }], limitations: ['x'] } as unknown as Recipe

describe('trying a recipe before it joins the site', () => {
  it('shows what the numbers would choose', async () => {
    const report = await tryRecipe(recipe, async () => page('<tr><td>A</td><td>5</td></tr><tr><td>B</td><td>9</td></tr><tr><td>C</td><td>7</td></tr>'))
    expect(report).toContain('Weapon / Attack: B 9, C 7, A 5')
  })
  it('refuses a game whose items are all alike', () => {
    const items = ['a', 'b', 'c'].map((id) => ({ id, kind: 'w', name: id, stats: { attack: 5 }, effects: [], tags: [], sourceUrl: '' }))
    expect(() => review(recipe, items)).toThrow(/same/)
  })
  it('refuses a statistic typed into the recipe', () => {
    const typed = (extra: object) => ({ ...recipe, tables: [{ ...recipe.tables[0]!, ...extra }] }) as Recipe
    expect(() => assertNoTypedNumbers(typed({ rows: [{ Name: 'A', Atk: '99' }] }))).toThrow(/Atk/)
    expect(() => assertNoTypedNumbers(typed({ set: { Atk: '99' } }))).toThrow(/Atk/)
    expect(() => assertNoTypedNumbers(typed({ rows: [{ Name: 'Sword' }], set: { type: 'Sword' } }))).not.toThrow()
  })
})

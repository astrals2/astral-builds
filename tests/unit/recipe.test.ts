import { describe, expect, it } from 'vitest'
import { contextFrom, evaluateContext, indexItems } from '../../src/core/engine'
import { recipeSpecs } from '../../scripts/builds/games/recipe'
import { recipeItems, rows } from '../../scripts/ingest/sources/recipe'
import { recipeGame, type Recipe } from '../../src/games/recipe'

const recipe: Recipe = {
  slug: 'demo', name: 'Demo', section: 'RPGs',
  source: { name: 'Demo data', url: 'https://example.org', licence: 'MIT', reliability: 'high', notes: 'n' },
  stats: { attack: 'Attack', defense: 'Defense' },
  tables: [
    { kind: 'class', label: 'Classes', url: 'u', format: 'json', at: 'data.classes', id: 'key', name: 'name', stats: {} },
    { kind: 'gear', label: 'Gear', url: 'u', format: 'csv', id: 'id', name: 'title', stats: { attack: 'atk', defense: 'def' }, classes: 'who', where: { rarity: ['rare', 'epic'] } },
  ],
  slots: [{ id: 'class', label: 'Class', kind: 'class', required: true }, { id: 'gear', label: 'Gear', kind: 'gear', count: 2 }],
  subject: 'class', limitations: ['Demo.'],
}
const classes = rows(JSON.stringify({ data: { classes: { knight: { name: 'Knight' } } } }), recipe.tables[0]!)
const gear = rows('id,title,atk,def,who,rarity\na,Sword,10,0,knight,rare\nb,Staff,50,0,mage,rare\nc,Shield,0,8,,epic\nd,Junk,99,99,,common\n', recipe.tables[1]!)
const items = recipeItems(recipe, [classes, gear])

describe('recipes', () => {
  it('reads nested JSON and CSV, filters rows and links items to classes by name', () => {
    expect(items.map((i) => [i.kind, i.name])).toEqual([['class', 'Knight'], ['gear', 'Sword'], ['gear', 'Staff'], ['gear', 'Shield']])
    expect(items[1]).toMatchObject({ stats: { attack: 10 }, data: { classes: ['class-knight'], unique: 'gear-sword' } })
  })
  it('gives a game that adds the numbers and refuses items of another class', () => {
    const game = recipeGame(recipe), index = indexItems(items)
    const run = (a: string, b: string) => evaluateContext(game, contextFrom({ game: 'demo', slots: { class: 'class-knight', 'gear-1': a, 'gear-2': b }, inputs: {} } as never, index, {}))
    expect(run('gear-a', 'gear-c').result.metrics).toMatchObject({ attack: 10, defense: 8 })
    expect(run('gear-b', 'gear-c').issues.some((i) => i.level === 'error')).toBe(true)
  })
  it('asks for one build per class and statistic', () => {
    expect(recipeSpecs(recipe, items).map((s) => [s.title, s.objective])).toEqual([['Knight: most attack', 'attack'], ['Knight: most defense', 'defense']])
  })
})

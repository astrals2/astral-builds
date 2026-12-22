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
  it('reads the tables of a MediaWiki page: era, section, percentages, effects and acquisition', () => {
    const wikitext = [
      '==Greece==', '===Sword===', '{| class="wikitable"', '! width="5%" |Name', '! width="5%" |Rarity', '!width="5%"|DPS (Max)', '!Engravings', '!Availability',
      '|-<section begin="x"/>', '![[Blade]]*<section begin="Blade"/>', '|Epic', '|7469', '| +23% Assassin Damage<br>+10.5% All Damage', '|Complete [[Command (quest)|Command]]<section end="Blade"/>',
      '|-', "![[File:a.png|25px]] ''Old Sword''", '|Rare', '|100', '|[[File:b.png|25px]] Poison', '|{{Cite}}Shop<ref>note</ref>', '|}', '<small>*DLC</small>',
    ].join('\n')
    const table: Recipe['tables'][number] = { kind: 'melee', label: 'Melee', url: 'u', format: 'wikitable', id: 'Name', name: 'Name', stats: { dps: 'DPS (Max)', assassin: 'Assassin Damage', all: 'All Damage' }, effects: ['Engravings'], acquisition: 'Availability', where: { era: ['Greece'], section: ['Sword'] } }
    const read = rows(JSON.stringify({ parse: { wikitext: { '*': wikitext } } }), table)
    const [blade, old] = recipeItems({ ...recipe, tables: [table], subject: undefined }, [read])
    expect(blade).toMatchObject({ name: 'Blade', stats: { dps: 7469, assassin: 23, all: 10.5 }, effects: ['+23% Assassin Damage; +10.5% All Damage'], acquisition: 'Complete Command' })
    expect(old).toMatchObject({ name: 'Old Sword', stats: { dps: 100 }, effects: ['Poison'], acquisition: 'Shop' })
  })
  it('lists a keyed object of levels as text, showing levels from 1 up', () => {
    const table: Recipe['tables'][number] = { kind: 'gear', label: 'Gear', url: 'u', format: 'json', id: 'key', name: 'key', stats: {}, effects: ['skills'] }
    const [one] = recipeItems({ ...recipe, tables: [table], subject: undefined }, [rows(JSON.stringify({ Abe: { skills: { Dia: 0.1, Zio: 7 } } }), table)])
    expect(one!.effects).toEqual(['Dia; Zio (level 7)'])
  })
  it('reads the number after a label in a cell that holds several, taking the first of an upgrade series', () => {
    const table: Recipe['tables'][number] = { kind: 'gear', label: 'Gear', url: 'u', format: 'json', id: 'n', name: 'n', stats: { defense: 'Stats~Defence|Defense' } }
    const read = rows(JSON.stringify([{ n: 'A', Stats: 'Defence +11/12/14Charm +5' }, { n: 'B', Stats: 'Charm +3Defense +5' }, { n: 'C', Stats: 'Magical Defence +9' }]), table)
    expect(recipeItems({ ...recipe, tables: [table], subject: undefined }, [read]).map((i) => i.stats)).toEqual([{ defense: 11 }, { defense: 5 }, {}])
  })
  it('reads a label that starts a sentence, but not one after an abbreviated qualifier', () => {
    const table: Recipe['tables'][number] = { kind: 'gear', label: 'Gear', url: 'u', format: 'json', id: 'n', name: 'n', stats: { defense: 'Text~Defence' } }
    const read = rows(JSON.stringify([{ n: 'A', Text: 'A sturdy coat. Defence +16' }, { n: 'B', Text: 'Mag. Defence +9' }]), table)
    expect(recipeItems({ ...recipe, tables: [table], subject: undefined }, [read]).map((i) => i.stats)).toEqual([{ defense: 16 }, {}])
  })
  it('leaves an item open to everyone when the source says All', () => {
    const open = rows('id,title,atk,def,who,rarity\ne,Cap,1,1,All,rare\n', recipe.tables[1]!)
    expect(recipeItems(recipe, [classes, open])[1]!.data).not.toHaveProperty('classes')
  })
  it('drops the rows that "except" names', () => {
    const table = { ...recipe.tables[1]!, except: { who: ['mage'] } }
    expect(recipeItems({ ...recipe, tables: [recipe.tables[0]!, table] }, [classes, gear]).map((i) => i.name)).toEqual(['Knight', 'Sword', 'Shield'])
  })
  it('names an icon that only links to something by the title of the link', () => {
    const table: Recipe['tables'][number] = { kind: 'gear', label: 'Gear', url: 'u', format: 'html', id: 'Name', name: 'Name', stats: {} }
    const html = '<table><tr><th>Name</th><th>Equip</th></tr><tr><td><a title="Club">Club</a></td><td><a title="Hero"><img src="h.png"></a> <a title="Sage"><img src="s.png"></a></td></tr></table>'
    expect(rows(html, table, 'p')[0]).toMatchObject({ Name: 'Club', Equip: 'Hero, Sage,' })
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

import { describe, expect, it } from 'vitest'
import { buildNoun, clip, itemTitle, joinNames } from '@/modules/seo'
import { getAdapter } from '@/games/registry'
import { getT } from '@/lib/i18n'
import robots from '@/app/robots'

const t = getT('en')
describe('titles', () => {
  it('uses the words players of each kind of game search for', () => {
    expect(buildNoun(getAdapter('destiny-2')!)).toBe('Builds & Loadouts')
    expect(buildNoun(getAdapter('pokemon-scarlet-violet')!)).toBe('Builds & Movesets')
    expect(buildNoun(getAdapter('warframe')!)).toBe('Builds & Mods')
    expect(buildNoun(getAdapter('persona-5')!)).toBe('Builds')
  })
  it('promises builds only where there are some', () => {
    const wisp = { id: 'wisp', kind: 'warframe', name: 'Wisp', stats: { health: 1 }, effects: ['Motes'], tags: [] }
    expect(itemTitle(t, wisp, 'Warframe', null)).toBe('Wisp Stats & Effects — Warframe')
    expect(itemTitle(t, { ...wisp, effects: [], stats: {} }, 'Warframe', null)).toBe('Wisp — Warframe')
    expect(itemTitle(t, { ...wisp, name: 'Gengar' }, 'Pokémon Scarlet and Violet', 'Builds & Movesets')).toBe('Gengar Builds & Movesets — Pokémon Scarlet and Violet')
  })
})
describe('descriptions', () => {
  it('cuts between words', () => {
    expect(clip('one two three four', 12)).toBe('one two…'); expect(clip('short', 12)).toBe('short'); expect(clip('one two three. Four', 14)).toBe('one two three.')
  })
  it('joins names the way each language does', () => { expect(joinNames(t, ['A', 'B', 'C'])).toBe('A, B and C'); expect(joinNames(getT('pt-br'), ['A', 'B'])).toBe('A e B') })
})
it('robots.txt never hides a page whose noindex has to be read', () => {
  const r = robots()
  expect(r.rules).toEqual({ userAgent: '*', allow: '/', disallow: ['/api/'] }); expect(r.sitemap).toMatch(/\/sitemap\.xml$/)
})

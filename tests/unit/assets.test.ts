import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { gameArt, itemImages } from '@/assets'
import { subjectArt } from '@/assets/subject'
import { archetypeOf } from '@/games/presentation'
import nextConfig from '../../next.config'

const manifests = readdirSync('data/assets').map((f) => f.replace('.json', ''))

describe('pictures', () => {
  it.each(manifests)('%s: every picture belongs to an item and its server is allowed by the content policy', async (slug) => {
    const ids = new Set((JSON.parse(readFileSync(`data/games/${slug}.json`, 'utf8')).items as { id: string }[]).map((i) => i.id))
    const images = await itemImages(slug)
    const csp = (await nextConfig.headers())[0]!.headers.find((h) => h.key === 'Content-Security-Policy')!.value
    const allowed = /img-src ([^;]+)/.exec(csp)![1]!.split(' ')
    expect(Object.keys(images).length).toBeGreaterThan(0)
    expect(Object.keys(images).filter((id) => !ids.has(id))).toEqual([])
    // A source ending in / is a path; any other is an origin.
    const passes = (u: string) => allowed.some((a) => (a.endsWith('/') ? u.startsWith(a) : new URL(u).origin === a))
    expect(Object.values(images).filter((u) => !passes(u)).slice(0, 3)).toEqual([])
    expect(allowed).toContain(new URL(gameArt('warframe')!.capsule).origin)
  })
  it('has nothing for a game without pictures or a path that is not a game', async () => {
    expect(await itemImages('ultima-online')).toEqual({})
    expect(await itemImages('../games/nethack')).toEqual({})
    expect(gameArt('../games/nethack')).toBeNull()
  })
  it('arranges the equipment screen by kind of game', () => {
    expect([archetypeOf('warframe'), archetypeOf('league-of-legends'), archetypeOf('elden-ring'), archetypeOf('nothing')]).toEqual(['arsenal', 'champion', 'paperdoll', 'generic'])
  })
})

describe('large art', () => {
  it('derives the tall or wide art of a subject from its icon, only where the server has one', () => {
    expect(subjectArt('https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/Aatrox.png')).toBe('https://ddragon.leagueoflegends.com/cdn/img/champion/loading/Aatrox_0.jpg')
    expect(subjectArt('https://enka.network/ui/UI_AvatarIcon_Aino.png')).toBe('https://enka.network/ui/UI_Gacha_AvatarImg_Aino.png')
    expect(subjectArt('https://ddragon.leagueoflegends.com/cdn/16.24.1/img/item/1001.png')).toBeNull()
    expect(subjectArt(undefined)).toBeNull()
  })
  it('uses the wide library art for banners', () => expect(gameArt('warframe')!.banner).toMatch(/\/230410\/library_hero\.jpg$/))
})

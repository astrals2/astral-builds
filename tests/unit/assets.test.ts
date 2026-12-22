import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { gameArt, itemImages } from '@/assets'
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
    expect([...new Set(Object.values(images).map((u) => new URL(u).origin))].filter((o) => !allowed.includes(o))).toEqual([])
    expect(allowed).toContain(new URL(gameArt('warframe')!.capsule).origin)
  })
  it('has nothing for a game without pictures or a path that is not a game', async () => {
    expect(await itemImages('nethack')).toEqual({})
    expect(await itemImages('../games/nethack')).toEqual({})
    expect(gameArt('nethack')).toBeNull()
  })
  it('arranges the equipment screen by kind of game', () => {
    expect([archetypeOf('warframe'), archetypeOf('league-of-legends'), archetypeOf('elden-ring'), archetypeOf('nothing')]).toEqual(['arsenal', 'champion', 'paperdoll', 'generic'])
  })
})

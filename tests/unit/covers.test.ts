import { describe, expect, it } from 'vitest'
import { gameArt } from '@/assets'
import { catalog } from '@/games/catalog'
import nextConfig from '../../next.config'

describe('covers', () => {
  it('gives every game of the catalogue a cover the content policy allows', async () => {
    const allowed = /img-src ([^;]+)/.exec((await nextConfig.headers())[0]!.headers.find((h) => h.key === 'Content-Security-Policy')!.value)![1]!.split(' ')
    expect(catalog.filter((g) => !gameArt(g.slug)).map((g) => g.slug)).toEqual([])
    expect(catalog.map((g) => gameArt(g.slug)!.capsule).filter((u) => !allowed.includes(new URL(u).origin))).toEqual([])
  })
})

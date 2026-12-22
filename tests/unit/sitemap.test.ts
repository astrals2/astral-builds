import { describe, expect, it } from 'vitest'
import { pages } from '@/server/sitemap-pages'

describe('sitemap parts', () => {
  it('lists enough files for every build and none for an empty set', () => {
    expect([pages(0, 5000), pages(1, 5000), pages(5000, 5000), pages(12764, 5000)]).toEqual([0, 1, 1, 3])
  })
})

import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { config } from '@/proxy'

describe('proxy', () => {
  const runs = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path)
  it('leaves the search engine ownership file at its own address', () => {
    expect(existsSync('public/googlef9f2ba411e48e33f.html')).toBe(true)
    expect(runs('/googlef9f2ba411e48e33f.html')).toBe(false)
    expect(runs('/games')).toBe(true)
  })
})

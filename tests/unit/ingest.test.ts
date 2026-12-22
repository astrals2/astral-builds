import { describe, expect, it } from 'vitest'
import { handicraftBars, trueRaw } from '../../scripts/ingest/sources/monster-hunter'
import { parseCsv } from '../../scripts/ingest/util'

describe('parseCsv', () => {
  it('reads quoted commas, doubled quotes, line breaks and short rows', () => {
    expect(parseCsv('a,b\r\n"x, ""y""","1\n2"\nz\n')).toEqual([{ a: 'x, "y"', b: '1\n2' }, { a: 'z', b: '' }])
  })
})

describe('Monster Hunter: World source', () => {
  it('turns the attack shown in the game into true raw', () => {
    expect(trueRaw('great-sword', 1008)).toBe(210)
    expect(trueRaw('bow', 312)).toBe(260)
  })
  it('takes ten units off the last colour for each missing Handicraft level', () => {
    const bars = handicraftBars({ red: 60, orange: 120, yellow: 80, green: 60, blue: 30, white: 50, purple: 0 }, false)
    expect(bars).toHaveLength(6)
    expect(bars[0]).toMatchObject({ blue: 30, white: 0 })
    expect(bars[3]).toMatchObject({ blue: 30, white: 30 })
    expect(bars[5]).toMatchObject({ white: 50 })
  })
  it('gives Handicraft nothing on a weapon whose bar is already full', () => {
    const bars = handicraftBars({ red: 100, orange: 100, yellow: 100, green: 100, blue: 0, white: 0, purple: 0 }, true)
    expect(new Set(bars.map((b) => JSON.stringify(b))).size).toBe(1)
  })
})

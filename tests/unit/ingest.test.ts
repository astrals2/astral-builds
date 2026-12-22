import { crc32, deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { handicraftBars, trueRaw } from '../../scripts/ingest/sources/monster-hunter'
import { parseCsv, unzip } from '../../scripts/ingest/util'

describe('parseCsv', () => {
  it('takes another separator', () => {
    expect(parseCsv('a;b\n1,5;2', ';')).toEqual([{ a: '1,5', b: '2' }])
  })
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

describe('unzip', () => {
  const archive = (name: string, body: Buffer) => {
    const packed = deflateRawSync(body), n = Buffer.from(name), local = Buffer.alloc(30), entry = Buffer.alloc(46), end = Buffer.alloc(22)
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(body.length, 22); local.writeUInt16LE(n.length, 26)
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(crc32(body), 16); entry.writeUInt32LE(packed.length, 20); entry.writeUInt32LE(body.length, 24); entry.writeUInt16LE(n.length, 28)
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + n.length, 12); end.writeUInt32LE(30 + n.length + packed.length, 16)
    return Buffer.concat([local, n, packed, entry, n, end])
  }
  it('reads only the files asked for', () => {
    expect(unzip(archive('a.csv', Buffer.from('hello')), ['a.csv']).get('a.csv')).toBe('hello')
    expect(() => unzip(archive('a.csv', Buffer.from('hello')), ['b.csv'])).toThrow(/b.csv/)
  })
  it('refuses something that is not an archive', () => expect(() => unzip(Buffer.from('nope'), [])).toThrow(/zip/))
})

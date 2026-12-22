import { describe, expect, it } from 'vitest'
import { pool, reserve, retryable, runGames } from '../../scripts/ingest/pipeline'

describe('ingest pipeline', () => {
  it('gives parallel calls to one host separate turns', () => {
    const hits = new Map<string, number>()
    expect([reserve(hits, 'a', 1000), reserve(hits, 'a', 1000), reserve(hits, 'b', 1000), reserve(hits, 'a', 1000)]).toEqual([0, 500, 0, 1000])
  })
  it('tries again after timeouts and server errors, not after a missing file', () => {
    expect([new DOMException('x', 'TimeoutError'), new TypeError('x'), { retry: true }, { retry: false }, new Error('x')].map(retryable)).toEqual([true, true, true, false, false])
  })
  it('never runs more than the limit and keeps the order', async () => {
    let now = 0, peak = 0
    const out = await pool([3, 1, 2, 0], 2, async (n) => { peak = Math.max(peak, ++now); await new Promise((r) => setTimeout(r, n)); now--; return n })
    expect(out).toEqual([3, 1, 2, 0]); expect(peak).toBe(2)
  })
  it('records a failed source, carries on, and keeps changed games pending', async () => {
    const report = await runGames(['a', 'b', 'c'], async (s) => { if (s === 'b') throw new Error('503 from b'); return { changed: s === 'c', version: '1' } }, { games: {}, pending: ['z'] })
    expect(report.games.a).toMatchObject({ ok: true, changed: false }); expect(report.games.b).toMatchObject({ ok: false, error: '503 from b' })
    expect(report.pending).toEqual(['z', 'c'])
  })
})

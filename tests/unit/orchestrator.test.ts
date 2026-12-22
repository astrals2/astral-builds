import { describe, expect, it } from 'vitest'
import { decide, FRESH, readLimit, sessionEnv } from '../../scripts/expansion/policy'

const event = (status: string, rateLimitType: string, extra = {}) => ({ type: 'rate_limit_event', rate_limit_info: { status, rateLimitType, resetsAt: 2000, ...extra } })
const session = { code: 0, killed: null, error: '', progressed: true }

describe('quota events', () => {
  it('calls only a refused weekly window exhausted', () => {
    expect(readLimit(event('rejected', 'seven_day'))).toEqual({ kind: 'weekly' })
    expect(readLimit(event('rejected', 'five_hour'))).toEqual({ kind: 'short', until: 2_000_000 })
    expect(readLimit(event('allowed_warning', 'seven_day', { utilization: 0.99 }))).toBeNull()
    expect(readLimit(event('allowed', 'seven_day', { isUsingOverage: true }))).toEqual({ kind: 'overage' })
    expect(readLimit({ type: 'result', result: 'usage limit reached' })).toBeNull()
  })
})

describe('what happens after a session', () => {
  const after = (s: object, c = FRESH) => decide({ ...session, limit: null, ...s }, c, 0)
  it('starts another session after a normal end', () => expect(after({}).action).toBe('next'))
  it('shuts down for the weekly limit and for nothing else', () => {
    expect(after({ limit: { kind: 'weekly' }, code: 1 }).action).toBe('shutdown')
    expect(after({ limit: { kind: 'overage' } }).action).toBe('stop')
    expect(after({ code: 1, error: 'API Error: 401 authentication_error' }).action).toBe('stop')
    expect(after({ code: 1, error: 'fetch failed' }).action).toBe('wait')
    expect(after({ code: 1, error: 'usage limit reached' }).action).toBe('wait')
  })
  it('waits for the short window to reopen', () => expect(after({ limit: { kind: 'short', until: 90_000 }, code: 1 })).toMatchObject({ action: 'wait', waitMs: 150_000 }))
  it('waits longer each time and gives up after six failures', () => {
    let c = FRESH
    const waits: number[] = []
    for (let i = 0; i < 5; i++) { const d = after({ code: 1, error: 'x' }, c); c = d.counters; waits.push(d.waitMs / 60_000) }
    expect(waits).toEqual([1, 5, 15, 30, 60])
    expect(after({ code: 1, error: 'x' }, c).action).toBe('stop')
  })
  it('gives up when sessions keep ending without progress', () => {
    let c = FRESH, last = 'next'
    for (let i = 0; i < 5; i++) { const d = after({ progressed: false }, c); c = d.counters; last = d.action }
    expect(last).toBe('stop')
    expect(after({}, c).counters).toEqual(FRESH)
  })
})

describe('session environment', () => {
  it('keeps the login and drops keys instead of replacing them with a junk value', () => {
    const env = sessionEnv({ CLAUDE_CONFIG_DIR: 'c', ANTHROPIC_API_KEY: 'k', GITHUB_TOKEN: 't', GH_TOKEN: 't', CLAUDECODE: '1', PATH: 'p' })
    expect([env.CLAUDE_CONFIG_DIR, env.PATH, env.ANTHROPIC_API_KEY, env.CLAUDECODE, env.GITHUB_TOKEN, env.GH_TOKEN]).toEqual(['c', 'p', undefined, undefined, undefined, undefined])
  })
})

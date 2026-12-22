/** Every decision of the orchestrator, without processes or files. */
export type Limit = { kind: 'weekly' } | { kind: 'short'; until: number } | { kind: 'overage' }
export interface Counters { failures: number; idle: number }
export const FRESH: Counters = { failures: 0, idle: 0 }
export interface Outcome { code: number | null; killed: 'timeout' | 'stalled' | 'limit' | null; error: string; progressed: boolean; limit: Limit | null }
export interface Decision { action: 'next' | 'wait' | 'stop' | 'shutdown'; waitMs: number; reason: string; counters: Counters }

/** Only the structured event of the CLI counts. Text about limits can come from anywhere. */
export function readLimit(event: unknown): Limit | null {
  const e = event as { type?: string; rate_limit_info?: { status?: string; rateLimitType?: string; resetsAt?: number; isUsingOverage?: boolean } }
  const info = e?.type === 'rate_limit_event' ? e.rate_limit_info : undefined
  if (!info) return null
  const weekly = info.rateLimitType === 'seven_day' || info.rateLimitType === 'seven_day_sonnet'
  if (info.status === 'rejected' && weekly) return { kind: 'weekly' }
  if (info.isUsingOverage) return { kind: 'overage' }
  if (info.status === 'rejected' && info.resetsAt) return { kind: 'short', until: info.resetsAt * 1000 }
  return null
}

const BACKOFF = [1, 5, 15, 30, 60]
export function decide(o: Outcome, c: Counters, now: number): Decision {
  const d = (action: Decision['action'], reason: string, waitMs = 0, counters = c): Decision => ({ action, reason, waitMs, counters })
  if (o.limit?.kind === 'weekly') return d('shutdown', 'The weekly limit of the subscription is used up.')
  if (o.limit?.kind === 'overage') return d('stop', 'The CLI reports paid extra usage. Stopped so that nothing is charged.')
  if (o.limit?.kind === 'short') return d('wait', 'A short usage window is closed until it resets.', Math.max(0, o.limit.until - now) + 60_000)
  if (o.code !== 0 || o.killed) {
    if (/\b401\b|authentication|invalid api key|please run \/login|oauth token/i.test(o.error)) return d('stop', 'Authentication failed.')
    const failures = c.failures + 1
    if (failures > BACKOFF.length) return d('stop', `${failures} sessions failed in a row.`)
    return d('wait', `Session failed (${o.killed ?? (o.error.slice(0, 120) || `exit ${o.code}`)}).`, BACKOFF[failures - 1]! * 60_000, { ...c, failures })
  }
  if (o.progressed) return d('next', 'Session ended and the repository advanced.', 0, FRESH)
  const idle = c.idle + 1
  if (idle >= 5) return d('stop', `${idle} sessions ended without progress.`)
  return d('wait', 'Session ended without progress.', BACKOFF[idle - 1]! * 60_000, { failures: 0, idle })
}

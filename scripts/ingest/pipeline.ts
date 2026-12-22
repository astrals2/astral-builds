/** The parts of an update run that need no network: turns per host, retries, a bounded pool and the report. */
export const SPACING = 500

/** Takes the next free turn for a host and says how long to wait for it. Taking and recording happen together. */
export function reserve(hits: Map<string, number>, host: string, now = Date.now()): number {
  const at = Math.max(now, (hits.get(host) ?? -Infinity) + SPACING)
  hits.set(host, at)
  return at - now
}

export const retryable = (error: unknown) => (error as { retry?: boolean }).retry ?? ['TypeError', 'TimeoutError'].includes((error as Error).name)

export async function pool<T, R>(list: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(list.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, async () => { while (next < list.length) { const i = next++; out[i] = await fn(list[i]!) } }))
  return out
}

export interface GameRun { changed: boolean; version?: string; items?: number; sources?: { name: string; url: string; licence: string; reliability: string; verifiedAt: string }[]; summary?: string }
export type Entry = Partial<GameRun> & { ok: boolean; at: string; ms: number; error?: string }
export interface Report { games: Record<string, Entry>; pending: string[] }

/** Runs every game on its own. `save` is called after each one, so an interrupted run loses nothing. */
export async function runGames(slugs: string[], fetchGame: (slug: string) => Promise<GameRun>, report: Report, save: (r: Report) => void = () => {}, limit = 4): Promise<Report> {
  await pool(slugs, limit, async (slug) => {
    const start = Date.now()
    try {
      const run = await fetchGame(slug)
      report.games[slug] = { ...run, ok: true, at: new Date().toISOString(), ms: Date.now() - start }
      if (run.changed && !report.pending.includes(slug)) report.pending.push(slug)
    } catch (error) {
      report.games[slug] = { ok: false, at: new Date().toISOString(), ms: Date.now() - start, error: (error as Error).message.slice(0, 300) }
    }
    save(report)
  })
  return report
}

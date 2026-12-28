/**
 * For what a public page can do without: community builds, ratings, history. When the database
 * is unreachable (a plan limit, an outage) the catalogue must still open.
 */
let downUntil = 0
/** `DATABASE_OFF=1` stops these reads altogether, for as long as the database is known to be blocked. */
export const switchedOff = () => process.env.DATABASE_OFF === '1'
/** True while optional reads are being skipped, so a missing answer may not mean there is nothing. */
export const unavailable = () => switchedOff() || Date.now() < downUntil
/** 53000 is how Neon refuses a project over its quota. It does not pass in seconds. */
const pause = (e: unknown) => ((e as { code?: string }).code === '53000' ? 600_000 : 30_000)
export async function optional<T>(read: () => Promise<T>, without: T): Promise<T> {
  if (unavailable()) return without
  try { return await read() } catch (e) {
    console.error('database unavailable', e)
    // Do not make every page wait for the same failure.
    downUntil = Date.now() + pause(e)
    return without
  }
}

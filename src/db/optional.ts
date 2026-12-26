/**
 * For what a public page can do without: community builds, ratings, history. When the database
 * is unreachable (a plan limit, an outage) the catalogue must still open.
 */
let downUntil = 0
export async function optional<T>(read: () => Promise<T>, without: T): Promise<T> {
  if (Date.now() < downUntil) return without
  try { return await read() } catch (e) {
    console.error('database unavailable', e)
    // Do not make every page wait for the same failure.
    downUntil = Date.now() + 30_000
    return without
  }
}

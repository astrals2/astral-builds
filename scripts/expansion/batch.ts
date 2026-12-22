/** Which games the expansion works on next. Pure, so a stopped run resumes where it was. */
export interface Queued { slug: string; state: string; attempts?: number }
export interface Batch { number: number; games: string[] }
type Entries = Record<string, { state: string; reason: string; attempts?: number }>

const ORDER = ['Validating', 'Implementing', 'Source verified', 'Researching', 'Pending', 'Source found']
const rank = (g: Queued) => ORDER.indexOf(g.state)
// A source that needs permission cannot be acted on, so it comes after every other game.
const waits = (g: Queued) => Number(g.state === 'Source found')

export function nextBatch(queue: Queued[], current: Batch | null, size = 10): Batch {
  const open = current?.games.filter((s) => queue.some((g) => g.slug === s && g.state !== 'Blocked')) ?? []
  if (current && open.length) return { number: current.number, games: open }
  const games = queue.filter((g) => rank(g) >= 0).sort((a, b) => waits(a) - waits(b) || (a.attempts ?? 0) - (b.attempts ?? 0) || rank(a) - rank(b)).slice(0, size)
  return { number: (current?.number ?? 0) + 1, games: games.map((g) => g.slug) }
}

/** Ends a batch: what is still queued goes behind the games not yet tried. */
export function closeBatch(entries: Entries, batch: Batch, queue: Queued[]) {
  const out = { ...entries }
  for (const slug of batch.games) {
    const game = queue.find((g) => g.slug === slug)
    if (!game) continue
    const entry = out[slug] ?? { state: game.state, reason: 'No source checked yet.' }
    out[slug] = { ...entry, attempts: (entry.attempts ?? 0) + 1 }
  }
  return { queue: out, batch: { number: batch.number, games: [] } }
}

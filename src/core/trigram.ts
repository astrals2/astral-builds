/** The two similarity measures of Postgres' pg_trgm, for text that is not in a table of its own. */
const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
const trigrams = (s: string): string[] => words(s).flatMap((w) => { const x = [...`  ${w} `]; return x.slice(2).map((_, i) => x[i]! + x[i + 1]! + x[i + 2]!) })

/** Text with the padding of its trigrams, so that each one can be found in it as plain text. */
export const fold = (s: string) => `  ${words(s).join('  ')} `

/** Compares one term with many texts without splitting the term again each time. */
export function matcher(term: string) {
  const want = new Set(trigrams(term))
  const split = (text: string) => { const list = trigrams(text), set = new Set(list); let common = 0; for (const t of set) if (want.has(t)) common++; return { list, set, common } }
  const list = [...want]
  return {
    /** A quick no: false when the text, already folded, shares too few trigrams for either score to pass `above`. */
    near(folded: string, above: number): boolean {
      let misses = list.length - Math.floor(above * list.length)
      for (const t of list) if (!folded.includes(t) && --misses <= 0) return false
      return true
    },
    /** Shared trigrams over all trigrams of both. */
    similarity(text: string): number { const { set, common } = split(text); return common ? common / (want.size + set.size - common) : 0 },
    /** The best similarity between the term and any stretch of the text. Scores that cannot pass `above` are not worked out. */
    wordSimilarity(text: string, above = 0): number {
      const { list, common } = split(text)
      if (!common || common / want.size <= above) return 0
      let best = 0
      for (let from = 0; from < list.length; from++) {
        if (!want.has(list[from]!)) continue
        const seen = new Set<string>(); let hit = 0
        for (let to = from; to < list.length; to++) {
          const t = list[to]!
          if (seen.has(t)) continue
          seen.add(t)
          if (want.has(t)) { hit++; best = Math.max(best, hit / (want.size + seen.size - hit)) }
        }
      }
      return best
    },
  }
}
export const similarity = (a: string, b: string) => matcher(a).similarity(b)
export const wordSimilarity = (a: string, b: string) => matcher(a).wordSimilarity(b)

export const TIERS = ['S', 'A', 'B', 'C', 'D'] as const
export type Tier = (typeof TIERS)[number]
/** Share of the list that sits above the bottom edge of each tier. */
export const TIER_CUTS: Record<Tier, number> = { S: 0.05, A: 0.2, B: 0.5, C: 0.8, D: 1 }
/** Tier by position in the list. Equal scores always share a tier. */
export function rankTiers<T extends { value: number }>(rows: T[]): (T & { tier: Tier; rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.value - a.value)
  let rank = 0
  return sorted.map((r, i) => {
    if (i === 0 || sorted[i - 1]!.value - r.value > 1e-9) rank = i
    return { ...r, rank: rank + 1, tier: TIERS.find((t) => rank < Math.max(1, sorted.length * TIER_CUTS[t]))! }
  })
}

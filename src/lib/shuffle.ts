/** A new order on every call. */
export function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!] }
  return out
}
export const newSeed = () => Math.random().toString(36).slice(2, 8)

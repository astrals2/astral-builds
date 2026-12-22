import type { Recipe } from '../../src/games/recipe'

/** Numbers come from the source. A recipe may write names and types itself, never a statistic. */
export function assertNoTypedNumbers(r: Recipe) {
  for (const t of r.tables) for (const row of [...((t as { rows?: object[] }).rows ?? []), (t as { set?: object }).set ?? {}])
    for (const field of Object.values(t.stats)) if (Object.hasOwn(row, field)) throw new Error(`${r.slug}: "${field}" is a statistic of ${t.kind} and cannot be written in the recipe`)
}

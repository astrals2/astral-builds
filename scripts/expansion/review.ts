/** Checks one recipe on its own, without touching a file that other agents use. */
import type { GameItem } from '../../src/core/types'
import type { Recipe } from '../../src/games/recipe'
import { enough, recipeItems, rows } from '../ingest/sources/recipe'
import { assertNoTypedNumbers } from '../ingest/typed'

export function review(r: Recipe, items: GameItem[]): string {
  enough(r, items)
  const lines = [`${r.slug}: ${items.length} items`]
  let choices = 0
  for (const s of r.slots) for (const [stat, label] of Object.entries(r.stats)) {
    const own = items.filter((i) => i.kind === s.kind && i.stats[stat] !== undefined).sort((a, b) => b.stats[stat]! - a.stats[stat]!)
    if (!own.length) continue
    if (own[0]!.stats[stat] !== own.at(-1)!.stats[stat]) choices++
    lines.push(`${s.label} / ${label}: ${own.slice(0, 5).map((i) => `${i.name} ${i.stats[stat]}`).join(', ')}`)
  }
  if (!choices) throw new Error(`${r.slug}: every item has the same numbers, so there is nothing to choose`)
  return lines.join('\n')
}

export async function tryRecipe(r: Recipe, fetchText: (url: string) => Promise<string>): Promise<string> {
  assertNoTypedNumbers(r)
  const tables = []
  for (const t of r.tables) {
    const list = [...((t as { rows?: Record<string, unknown>[] }).rows ?? [])]
    for (const url of [t.url].flat()) list.push(...rows(await fetchText(url), t, url))
    tables.push(list)
  }
  return review(r, recipeItems(r, tables))
}

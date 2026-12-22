import type { GameBuilds, Quick } from '.'
import type { GameItem } from '../../../src/core/types'
import type { Recipe } from '../../../src/games/recipe'
import { recipes } from '../../../src/games/recipes'

const LIMIT = 30
export function recipeSpecs(r: Recipe, items: GameItem[]): Quick[] {
  const slot = r.slots.find((s) => s.kind === r.subject)
  const subjects: (GameItem | undefined)[] = slot ? items.filter((i) => i.kind === r.subject) : [undefined]
  return subjects.flatMap((who) => Object.entries(r.stats).map(([stat, label]): Quick => ({
    title: `${who ? `${who.name}: ` : ''}most ${label.toLowerCase()}`, category: 'statistic', objective: stat, equip: who ? { [slot!.id]: who.id } : {},
    summary: `The equipment with the most ${label.toLowerCase()}${who ? ` for ${who.name}` : ''} among the items of ${r.source.name}.`,
    when: `You want as much ${label.toLowerCase()} as possible.`, avoid: 'You care about effects that the numbers do not show.', adapt: 'Replace items you do not own with the next best in the list of each slot.',
  }))).slice(0, LIMIT)
}
export const recipeBuilds: Record<string, GameBuilds> = Object.fromEntries(recipes.map((r) => [r.slug, { specs: (d) => recipeSpecs(r, d.items), fill: Object.entries(r.stats).map(([s, l]): [string, string] => [s, `Raises ${l.toLowerCase()} where the main goal is indifferent.`]) }]))

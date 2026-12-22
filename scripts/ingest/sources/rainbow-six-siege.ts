import type { GameDataset, GameItem } from '../../../src/core/types'
import { siege } from '../../../src/games/rainbow-six-siege'
import { getText } from '../http'
import { assertRobots } from '../robots'
import { today } from '../util'
import { enough, recipeItems } from './recipe'

const REPO = 'hanslhansl/rainbow-six-siege-weapon-statistics'

type Operators = Record<string, { weapons: string[] }>
interface Weapon { name: string; damages: Record<string, number>; pellets: number; rpm: number; capacity: number[] }

export function siegeItems(operators: Operators, weapons: Weapon[]): GameItem[] {
  const names = Object.keys(operators)
  return recipeItems(siege, [
    names.map((name) => ({ name })),
    // A damage of 0 is a distance the author did not measure.
    weapons.map((w) => ({
      name: w.name, rpm: w.rpm, capacity: w.capacity[0],
      damage: w.damages['5'] ? w.damages['5'] * w.pellets : undefined,
      operators: names.filter((n) => operators[n]!.weapons.some((x) => x.toLowerCase() === w.name.toLowerCase())),
    })),
  ])
}

async function read<T>(url: string): Promise<T> {
  await assertRobots(url)
  return JSON.parse(await getText(url)) as T
}

export async function rainbowSixSiege(): Promise<GameDataset> {
  const raw = `https://raw.githubusercontent.com/${REPO}/main/`
  const operators = await read<Operators>(`${raw}operators.json`)
  const files = await read<{ name: string }[]>(`https://api.github.com/repos/${REPO}/contents/weapons`)
  // File names are mostly lower case, and one starts with an underscore.
  const file = new Map(files.map((f) => [f.name.replace(/^_|\.json$/g, '').toLowerCase(), f.name]))
  const weapons: Weapon[] = []
  for (const name of new Set(Object.values(operators).flatMap((o) => o.weapons))) {
    const found = file.get(name.toLowerCase())
    // A weapon without a file has no numbers; it is left out rather than guessed.
    if (!found) { console.warn(`rainbow-six-siege: no file for ${name}`); continue }
    weapons.push(await read<Weapon>(`${raw}weapons/${encodeURIComponent(found)}`))
  }
  return { game: siege.slug, version: `${siege.source.name} of ${today()}`, generatedAt: new Date().toISOString(), aux: {}, items: enough(siege, siegeItems(operators, weapons)), sources: [{ id: 'repository', type: 'public_dataset', verifiedAt: today(), ...siege.source }] }
}

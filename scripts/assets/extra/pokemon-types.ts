import type { Item } from '../lib'

/** PokeAPI's type ids: the official type badge of each type, as shown in the games. */
const ids: Record<string, number> = { Normal: 1, Fighting: 2, Flying: 3, Poison: 4, Ground: 5, Rock: 6, Bug: 7, Ghost: 8, Steel: 9, Fire: 10, Water: 11, Grass: 12, Electric: 13, Psychic: 14, Ice: 15, Dragon: 16, Dark: 17, Fairy: 18 }
const base = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/types/generation-viii/sword-shield'

/** A move shows its type's badge, not a picture of the move itself. */
export const moveType = (item: Item): string | undefined => {
  const type = (item as Item & { type?: unknown }).type
  const id = item.kind === 'move' && typeof type === 'string' ? ids[type] : undefined
  return id ? `${base}/${id}.png` : undefined
}

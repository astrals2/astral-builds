import { GENERATIONS } from './pokemon-generations'

/** Games that share their characters, so one character can be followed from game to game. `kind` is the kind of those items, and each has the same id in every game. */
export interface Series { slug: string; name: string; kind: string; games: readonly string[] }
export const seriesList: Series[] = [
  { slug: 'pokemon', name: 'Pokémon', kind: 'pokemon', games: [...GENERATIONS.map((g) => g.slug), 'pokemon-unite'] },
]
export const getSeries = (slug: string) => seriesList.find((s) => s.slug === slug)
export const seriesOf = (game: string) => seriesList.find((s) => s.games.includes(game))

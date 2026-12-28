import 'server-only'
import { cache } from 'react'
import { getAdapter } from '@/games/registry'
import { getSeries } from '@/games/series'
import { buildsWith, facetCounts, seriesMembers } from '@/modules/browse'
import { itemNames } from '@/modules/catalogue'
import { getDb } from './db'

/** One read per request, shared by the metadata, the page and its parts. */
export const countsOf = cache((game: string) => getDb().then((db) => facetCounts(db, getAdapter(game)!, true)))
export const buildsOf = cache((game: string, from: 'category' | 'inputs' | 'slots', id: string, value: string) => getDb().then((db) => buildsWith(db, game, { id, from }, value, undefined, true)))
export const namesOf = cache(async (game: string) => new Map(itemNames(game).map(([id, , name]) => [id, name])))
export const membersOf = cache((series: string, id?: string) => getDb().then((db) => seriesMembers(db, getSeries(series)!, id, true)))
/** Names of the items in a build, in the order of the game's slots and without repeats. */
export const uses = (game: string, slots: Record<string, string | null>, names: Map<string, string>, skip?: string) =>
  [...new Set(getAdapter(game)!.slots.flatMap((s) => { const id = slots[s.id]; return id && id !== skip ? names.get(id) ?? [] : [] }))]

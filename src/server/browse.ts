import 'server-only'
import { cache } from 'react'
import { getAdapter } from '@/games/registry'
import { getSeries } from '@/games/series'
import { buildsWith, facetCounts, seriesMembers } from '@/modules/browse'
import { readNames } from '@/modules/item-store'
import { pub } from './db'

/** One read per request, shared by the metadata, the page and its parts. */
export const countsOf = cache((game: string) => pub((q) => facetCounts(q, getAdapter(game)!)))
export const buildsOf = cache((game: string, from: 'category' | 'inputs' | 'slots', id: string, value: string) => pub((q) => buildsWith(q, game, { id, from }, value)))
export const namesOf = cache(async (game: string) => new Map((await pub((q) => readNames(q, game)))[0]?.list.map((i) => [i.id, i.name])))
export const membersOf = cache((series: string, id?: string) => pub((q) => seriesMembers(q, getSeries(series)!, id)))
/** Names of the items in a build, in the order of the game's slots and without repeats. */
export const uses = (game: string, slots: Record<string, string | null>, names: Map<string, string>, skip?: string) =>
  [...new Set(getAdapter(game)!.slots.flatMap((s) => { const id = slots[s.id]; return id && id !== skip ? names.get(id) ?? [] : [] }))]

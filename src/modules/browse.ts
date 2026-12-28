import { facetsOf, isHub, subjectSlots, type Facet, type FacetValue, type Key } from '@/core/browse'
import type { BuildConfig, GameAdapter } from '@/core/types'
import type { Db } from '@/db/client'
import { getAdapter } from '@/games/registry'
import type { Series } from '@/games/series'
import { itemNames } from './catalogue'
import { getGame } from './items'
import { listed } from './listed'
import { publicBuilds, type PublicBuild } from './public-builds'

/** The value of one key of a build, as text. */
const at = (b: PublicBuild, k: Key): string | null => { const v = k.from === 'category' ? b.category : b.config[k.from]?.[k.id]; return v == null ? null : String(v) }
const open = async (db: Db, game: string, catalogueOnly: boolean) => (await publicBuilds(db, game, catalogueOnly)).filter(listed)
const newer = (a: Date | undefined, b: Date) => (!a || b > a ? b : a)

export interface Counts { total: number; at?: Date; of(id: string, value: string): number; changed(id: string, value: string): Date | undefined; entries(id: string): { value: string; n: number }[] }
/** How many listed builds each value has. */
export async function facetCounts(db: Db, a: GameAdapter, catalogueOnly = false): Promise<Counts> {
  const keys: Key[] = [...facetsOf(a), ...subjectSlots(a).map((s) => ({ id: s.id, from: 'slots' as const }))].map(({ id, from }) => ({ id, from }))
  const builds = await open(db, a.slug, catalogueOnly), counts = new Map(keys.map((k) => [k.id, new Map<string, { n: number; at: Date }>()]))
  let last: Date | undefined
  for (const b of builds) {
    last = newer(last, b.updatedAt)
    for (const k of keys) {
      const value = at(b, k), of = counts.get(k.id)!
      if (value !== null) of.set(value, { n: (of.get(value)?.n ?? 0) + 1, at: newer(of.get(value)?.at, b.updatedAt) })
    }
  }
  return { total: builds.length, ...(last && { at: last }), of: (id, v) => counts.get(id)?.get(v)?.n ?? 0, changed: (id, v) => counts.get(id)?.get(v)?.at,
    entries: (id) => [...counts.get(id) ?? []].map(([value, { n }]) => ({ value, n })) }
}
export interface Hub { facet: Facet; value: FacetValue; n: number }
/** The values with enough builds to deserve a page. */
export const hubs = (a: GameAdapter, c: Counts): Hub[] => facetsOf(a).flatMap((facet) => facet.values.map((value) => ({ facet, value, n: c.of(facet.id, value.value) })).filter((h) => isHub(h.n, c.total)))

export interface Digest { slug: string; title: string; summary: string; category: string; origin: string; freshness: string; versionLabel: string; updatedAt: Date; metrics: Record<string, number | null>; objective: string | null; config: BuildConfig }
/** Listed builds with this value, the ones people verified first. */
export const buildsWith = async (db: Db, game: string, k: Key, value: string, limit = 240, catalogueOnly = false): Promise<Digest[]> => (await open(db, game, catalogueOnly)).filter((b) => at(b, k) === value)
  .sort((a, b) => Number(b.origin === 'verified') - Number(a.origin === 'verified') || a.title.localeCompare(b.title, 'en') || (a.slug < b.slug ? -1 : 1)).slice(0, limit)

/** Items of `kind` that builds are about: for each, where it stands and how many builds it has. */
export interface Member { id: string; name: string; games: { game: string; n: number; at: Date }[] }
export async function seriesMembers(db: Db, s: Series, only?: string, catalogueOnly = false): Promise<Member[]> {
  const found = new Map<string, Member>()
  for (const game of s.games) {
    const slot = getAdapter(game) && subjectSlots(getAdapter(game)!).find((x) => x.kinds.includes(s.kind))
    if (!slot || getGame(game)?.status !== 'available') continue
    const names = new Map(itemNames(game).map(([id, , name]) => [id, name])), here = new Map<string, { n: number; at: Date }>()
    for (const b of await open(db, game, catalogueOnly)) {
      const id = b.config.slots[slot.id]
      if (id && (!only || id === only)) here.set(id, { n: (here.get(id)?.n ?? 0) + 1, at: newer(here.get(id)?.at, b.updatedAt) })
    }
    for (const [id, x] of here) {
      const name = names.get(id)
      if (!name) continue
      const m = found.get(id) ?? { id, name, games: [] }
      m.games.push({ game, ...x }); found.set(id, m)
    }
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'))
}
/** In one game only, the page of that game already says everything. */
export const spansGames = (m: Member) => m.games.length > 1

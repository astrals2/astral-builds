import { facetsOf, isHub, subjectSlots, type Facet, type FacetValue, type Key } from '@/core/browse'
import type { BuildConfig, GameAdapter } from '@/core/types'
import type { Query } from '@/db/client'
import { getAdapter } from '@/games/registry'
import type { Series } from '@/games/series'
import { LISTED } from './builds'
import { readNames } from './item-store'

/** The value of one key of a build. `from` is one of three fixed words, never text from a visitor. */
const at = (from: string, id: string) => `case ${from} when 'category' then b.category else b.config->${from}->>${id} end`

export interface Counts { total: number; at?: Date; of(id: string, value: string): number; changed(id: string, value: string): Date | undefined; entries(id: string): { value: string; n: number }[] }
/** How many listed builds each value has, counted by the database. */
export async function facetCounts(q: Query, a: GameAdapter): Promise<Counts> {
  const keys: Key[] = [...facetsOf(a), ...subjectSlots(a).map((s) => ({ id: s.id, from: 'slots' as const }))].map(({ id, from }) => ({ id, from }))
  const rows = await q<{ key: string | null; value: string | null; n: number; at: Date }>(
    `with open as (select b.category, b.config, b.updated_at from builds b where b.game_slug = $1 and ${LISTED})
     select null as key, null as value, count(*)::int as n, max(updated_at) as at from open
     union all select k.from || '/' || k.id, x.value, count(*)::int, max(b.updated_at) from open b cross join jsonb_to_recordset($2::text::jsonb) as k(id text, "from" text)
       cross join lateral (select ${at('k.from', 'k.id')} as value) x where x.value is not null group by 1, 2`, [a.slug, JSON.stringify(keys)])
  const all = rows.find((r) => r.key === null)!, from = new Map(keys.map((k) => [k.id, k.from])), key = (id: string) => `${from.get(id)}/${id}`
  const find = (id: string, value: string) => rows.find((r) => r.key === key(id) && r.value === value)
  return { total: all.n, ...(all.at && { at: new Date(all.at) }), of: (id, v) => find(id, v)?.n ?? 0, changed: (id, v) => { const r = find(id, v); return r && new Date(r.at) },
    entries: (id) => rows.filter((r) => r.key === key(id)).map((r) => ({ value: r.value!, n: r.n })) }
}
export interface Hub { facet: Facet; value: FacetValue; n: number }
/** The values with enough builds to deserve a page. */
export const hubs = (a: GameAdapter, c: Counts): Hub[] => facetsOf(a).flatMap((facet) => facet.values.map((value) => ({ facet, value, n: c.of(facet.id, value.value) })).filter((h) => isHub(h.n, c.total)))

export interface Digest { slug: string; title: string; summary: string; category: string; origin: string; freshness: string; versionLabel: string; updatedAt: Date; metrics: Record<string, number | null>; objective: string | null; config: BuildConfig }
const DIGEST = `b.slug, b.title, b.summary, b.category, b.origin, b.freshness, v.label as "versionLabel", b.updated_at as "updatedAt", b.metrics, b.method->>'objective' as objective, b.config`
/** Listed builds with this value, the ones people verified first. */
export const buildsWith = (q: Query, game: string, k: Key, value: string, limit = 240) => q<Digest>(
  `select ${DIGEST} from builds b join game_versions v on v.id = b.version_id where b.game_slug = $1 and ${LISTED} and ${at('$2::text', '$3::text')} = $4 order by (b.origin = 'verified') desc, b.title, b.slug limit ${Math.trunc(limit)}`, [game, k.from, k.id, value])

/** Items of `kind` that builds are about: for each, where it stands and how many builds it has. */
export interface Member { id: string; name: string; games: { game: string; n: number; at: Date }[] }
export async function seriesMembers(q: Query, s: Series, only?: string): Promise<Member[]> {
  const slots = s.games.flatMap((game) => { const slot = getAdapter(game) && subjectSlots(getAdapter(game)!).find((x) => x.kinds.includes(s.kind)); return slot ? [{ game, slot: slot.id }] : [] })
  const rows = await q<{ game: string; id: string; n: number; at: Date }>(
    `select b.game_slug as game, b.config->'slots'->>k.slot as id, count(*)::int as n, max(b.updated_at) as at from jsonb_to_recordset($1::text::jsonb) as k(game text, slot text) join builds b on b.game_slug = k.game join games g on g.slug = b.game_slug
     where g.status = 'available' and ${LISTED} and b.config->'slots'->>k.slot is not null and ($2 = '' or b.config->'slots'->>k.slot = $2) group by 1, 2`, [JSON.stringify(slots), only ?? ''])
  const found = new Map<string, Member>(), names = new Map<string, Map<string, string>>()
  for (const game of new Set(rows.map((r) => r.game))) names.set(game, new Map((await readNames(q, game))[0]?.list.map((i) => [i.id, i.name])))
  for (const r of rows.sort((a, b) => s.games.indexOf(a.game) - s.games.indexOf(b.game))) {
    const name = names.get(r.game)?.get(r.id)
    if (!name) continue
    const m = found.get(r.id) ?? { id: r.id, name, games: [] }
    m.games.push({ game: r.game, n: r.n, at: new Date(r.at) }); found.set(r.id, m)
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'))
}
/** In one game only, the page of that game already says everything. */
export const spansGames = (m: Member) => m.games.length > 1

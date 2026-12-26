import { createHash } from 'node:crypto'
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib'
import type { GameItem } from '@/core/types'
import type { Query } from '@/db/client'
import { tidy } from './catalogue'

export { tidy }

/** An item as it is kept: with the version and source it came from, and whether the game still has it. */
export interface StoredItem { item: GameItem; version: number; source: string | null; at: number; removed?: true }
export interface Pack { live: GameItem[]; all: Map<string, StoredItem> }

const press = (v: unknown) => brotliCompressSync(JSON.stringify(v), { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_LGWIN]: 22 } }).toString('base64')
const open = <T>(s: string) => JSON.parse(brotliDecompressSync(Buffer.from(s, 'base64')).toString('utf8')) as T
const byName = new Intl.Collator('en').compare

export async function writeItems(q: Query, game: string, list: StoredItem[]) {
  const live = list.filter((x) => !x.removed), pack = press(list), names = press(live.map(({ item: i }) => [i.id, i.kind, i.name]))
  await q(`insert into game_items (game_slug, stamp, live, pack, names) values ($1, $2, $3::int, decode($4, 'base64'), decode($5, 'base64'))
    on conflict (game_slug) do update set stamp = excluded.stamp, live = excluded.live, pack = excluded.pack, names = excluded.names`, [game, createHash('sha256').update(pack).digest('hex'), live.length, pack, names])
}

/** Opened packs stay in memory, keyed by the hash of their content, so an update is seen at once. */
const KEEP = 12
const packs = new Map<string, Pack>()
const NONE: Pack = { live: [], all: new Map() }
/** The items are shared between requests: read them, never change them. */
export async function readItems(q: Query, game: string): Promise<Pack> {
  const known = [...packs.keys()]
  const [row] = await q<{ stamp: string; pack: string | null }>(`select stamp, case when stamp in (select jsonb_array_elements_text($2::text::jsonb)) then null else encode(pack, 'base64') end as pack from game_items where game_slug = $1`, [game, JSON.stringify(known)])
  if (!row) return NONE
  let pack = packs.get(row.stamp)
  if (!pack) {
    // Another request may have dropped it while this one was asking.
    const text = row.pack ?? (await q<{ pack: string }>(`select encode(pack, 'base64') as pack from game_items where game_slug = $1`, [game]))[0]!.pack
    const list = open<StoredItem[]>(text)
    pack = { live: list.filter((x) => !x.removed).map((x) => x.item).sort((a, b) => byName(a.name, b.name)), all: new Map(list.map((x) => [x.item.id, x])) }
  }
  packs.delete(row.stamp); packs.set(row.stamp, pack)
  if (packs.size > KEEP) packs.delete(packs.keys().next().value!)
  return pack
}
/** Moves items from the table they used to be in, one row each. Runs once, with migration 0005. */
export async function packExistingItems(q: Query) {
  for (const { game } of await q<{ game: string }>('select distinct game_slug as game from items')) {
    const rows = await q<GameItem & { version: number; source: string | null; at: Date; removed: boolean }>(
      `select id, kind, name, type, rarity, description, stats, effects, tags, acquisition, source_url as "sourceUrl", data, version_id::int as version, source_id as source, updated_at as at, removed from items where game_slug = $1 order by id`, [game])
    await writeItems(q, game, rows.map(({ version, source, at, removed, ...item }) => ({ item: tidy(item), version, source, at: new Date(at).getTime(), ...(removed && { removed: true as const }) })))
  }
}

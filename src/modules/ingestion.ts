import { createHash } from 'node:crypto'
import { datasetSchema } from '@/core/dataset-schema'
import { diffDatasets } from '@/core/diff'
import { evaluate, sanitizeConfig } from '@/core/engine'
import type { BuildConfig, GameDataset, GameItem } from '@/core/types'
import type { Db, Query } from '@/db/client'
import { catalog } from '@/games/catalog'
import { getAdapter } from '@/games/registry'
import { ITEM_COLUMNS } from './items'

/** Add catalogue games that are missing. Never overwrites what an admin changed. */
export async function syncCatalog(db: Db) {
  await db.system(
    `insert into games (slug, name, section, position, status, status_note, aliases)
     select x.slug, x.name, x.section, x.position, x.status::game_status, x.note, array(select jsonb_array_elements_text(x.aliases))
     from jsonb_to_recordset($1::text::jsonb) as x(slug text, name text, section text, position int, status text, note text, aliases jsonb)
     on conflict (slug) do update set name = excluded.name, section = excluded.section, position = excluded.position, aliases = excluded.aliases,
     -- A game that has data now stops waiting. Any other status was chosen by someone and stays.
     status = case when games.status in ('awaiting_data', 'in_development') and excluded.status = 'available' then excluded.status else games.status end,
     status_note = case when games.status in ('awaiting_data', 'in_development') and excluded.status = 'available' then excluded.status_note else games.status_note end`,
    [JSON.stringify(catalog.map((g, i) => ({ ...g, position: i + 1 })))])
}

export interface ApplyResult { status: 'ok' | 'unchanged'; added: number; removed: number; changed: number; affectedBuilds: number }

/** Publish a dataset: store the version, record what changed, and re-check every build. All or nothing. */
export async function applyDataset(db: Db, input: GameDataset): Promise<ApplyResult> {
  const dataset = datasetSchema.parse(input) as GameDataset, adapter = getAdapter(dataset.game)
  if (!adapter) throw new Error(`No adapter is registered for ${dataset.game}`)
  const checksum = createHash('sha256').update(JSON.stringify([dataset.items, dataset.aux])).digest('hex')
  const result = await db.tx(async (q): Promise<ApplyResult> => {
    const [current] = await q<{ id: number; checksum: string; adapter: string }>('select v.id::int as id, v.checksum, v.adapter_version as adapter from games g join game_versions v on v.id = g.current_version_id where g.slug = $1 for update of g', [dataset.game])
    if (current?.checksum === checksum && current.adapter === adapter.adapterVersion) return { status: 'unchanged', added: 0, removed: 0, changed: 0, affectedBuilds: 0 }
    const before = (await q<GameItem>(`select ${ITEM_COLUMNS} from items i where i.game_slug = $1 and not i.removed`, [dataset.game]))
    const [version] = await q<{ id: number }>(
      `insert into game_versions (game_slug, label, adapter_version, checksum, aux) values ($1, $2, $3, $4, $5::text::jsonb)
       on conflict (game_slug, checksum, adapter_version) do update set label = excluded.label returning id::int as id`, [dataset.game, dataset.version, adapter.adapterVersion, checksum, JSON.stringify(dataset.aux)])
    for (const s of dataset.sources) await q(
      `insert into sources (id, game_slug, name, url, type, licence, reliability, published_at, verified_at, notes) values ($1,$2,$3,$4,$5,$6,$7,$8::text::date,$9::text::date,$10)
       on conflict (id) do update set name = excluded.name, url = excluded.url, licence = excluded.licence, reliability = excluded.reliability, published_at = excluded.published_at, verified_at = excluded.verified_at, notes = excluded.notes`,
      [s.id, dataset.game, s.name, s.url, s.type, s.licence, s.reliability, s.publishedAt ?? null, s.verifiedAt, s.notes ?? ''])
    // jsonb drops key order, so compare against the same normalised form.
    const diff = diffDatasets({ items: before.map(normal) }, { items: dataset.items.map(normal) })
    for (let i = 0; i < dataset.items.length; i += 500) await q(
      `insert into items (game_slug, id, kind, name, type, rarity, description, stats, effects, tags, acquisition, source_id, source_url, data, version_id)
       select $1, x.id, x.kind, x.name, x.type, x.rarity, x.description, x.stats, x.effects, array(select jsonb_array_elements_text(x.tags)), x.acquisition, $2, x."sourceUrl", coalesce(x.data, '{}'), $3::int
       from jsonb_to_recordset($4::text::jsonb) as x(id text, kind text, name text, type text, rarity text, description text, stats jsonb, effects jsonb, tags jsonb, acquisition text, "sourceUrl" text, data jsonb)
       on conflict (game_slug, id) do update set kind = excluded.kind, name = excluded.name, type = excluded.type, rarity = excluded.rarity, description = excluded.description, stats = excluded.stats, effects = excluded.effects,
         tags = excluded.tags, acquisition = excluded.acquisition, source_id = excluded.source_id, source_url = excluded.source_url, data = excluded.data, version_id = excluded.version_id, removed = false, updated_at = now()`,
      [dataset.game, dataset.sources[0]!.id, version!.id, JSON.stringify(dataset.items.slice(i, i + 500))])
    if (diff.removed.length) await q('update items set removed = true, updated_at = now() where game_slug = $1 and id in (select jsonb_array_elements_text($2::text::jsonb))', [dataset.game, JSON.stringify(diff.removed)])
    if (current) {
      const names = new Map(before.map((i) => [i.id, i.name])), added = new Map(dataset.items.map((i) => [i.id, i.name]))
      const rows = [...diff.added.map((id) => ({ id, change: 'added', name: added.get(id), fields: [] })), ...diff.removed.map((id) => ({ id, change: 'removed', name: names.get(id), fields: [] })), ...diff.changed.map((c) => ({ id: c.id, change: 'changed', name: c.name, fields: c.fields }))]
      if (rows.length) await q(`insert into item_changes (game_slug, item_id, version_id, change, item_name, fields) select $1, x.id, $2::int, x.change, x.name, x.fields from jsonb_to_recordset($3::text::jsonb) as x(id text, change text, name text, fields jsonb)`, [dataset.game, version!.id, JSON.stringify(rows)])
    }
    await q(`update games set current_version_id = $2::int, updated_at = now() where slug = $1`, [dataset.game, version!.id])
    const affectedBuilds = current ? await recheckBuilds(q, dataset, version!.id, new Map(diff.changed.map((c) => [c.id, c.name]))) : 0
    return { status: 'ok', added: diff.added.length, removed: diff.removed.length, changed: diff.changed.length, affectedBuilds }
  })
  await db.system('insert into ingestion_jobs (game_slug, status, message, added, removed, changed, affected_builds) values ($1,$2,$3,$4,$5,$6,$7)', [dataset.game, result.status, dataset.version, result.added, result.removed, result.changed, result.affectedBuilds])
  return result
}

function sorted(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sorted)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)]))
  return v
}
const normal = (i: GameItem): GameItem => ({ ...i, stats: sorted(i.stats) as GameItem['stats'], data: sorted(i.data ?? {}) as Record<string, unknown> })

/**
 * Recalculate every build on the new data. A build stays current only if none of its items
 * changed and its numbers are the same; anything else is flagged for a person to look at.
 */
async function recheckBuilds(q: Query, dataset: GameDataset, versionId: number, changed: Map<string, string>): Promise<number> {
  const adapter = getAdapter(dataset.game)!, live = new Set(dataset.items.map((i) => i.id))
  const builds = await q<{ id: string; slug: string; title: string; author_id: string | null; config: BuildConfig; metrics: Record<string, number | null>; freshness: string }>(
    `select id, slug, title, author_id, config, metrics, freshness from builds where game_slug = $1 and freshness not in ('legacy')`, [dataset.game])
  let affected = 0
  for (const b of builds) {
    const used = Object.values(b.config.slots).filter((s): s is string => !!s), gone = used.filter((id) => !live.has(id)), touched = used.flatMap((id) => changed.get(id) ?? [])
    const { result, issues } = evaluate(adapter, sanitizeConfig(adapter, b.config), dataset.items, dataset.aux)
    const moved = Object.entries(result.metrics).filter(([k, v]) => { const old = b.metrics[k] ?? null; return v === null || old === null ? v !== old : Math.abs(v - old) > 1e-6 * Math.max(1, Math.abs(old)) }).map(([k]) => k)
    const invalid = issues.find((i) => i.level === 'error')
    let next: [string, string] | null = null
    if (gone.length) next = ['outdated', `No longer in the game data: ${gone.join(', ')}.`]
    else if (invalid) next = ['possibly_outdated', `No longer valid: ${invalid.message}`]
    else if (moved.length) next = ['awaiting_review', `Recalculated on ${dataset.version}. Changed: ${moved.slice(0, 6).join(', ')}.`]
    else if (touched.length) next = ['awaiting_review', `Changed in the game data: ${touched.join(', ')}. No calculated number moved.`]
    if (!next) { await q('update builds set version_id = $2::int, adapter_version = $3 where id = $1', [b.id, versionId, adapter.adapterVersion]); continue }
    affected++
    await q('update builds set freshness = $2::text::freshness, freshness_note = case when visibility = \'hidden\' then freshness_note else $3 end, metrics = $4::text::jsonb, version_id = $5::int, adapter_version = $6, verified_at = null where id = $1', [b.id, next[0], next[1].slice(0, 500), JSON.stringify(result.metrics), versionId, adapter.adapterVersion])
    if (b.author_id && b.freshness !== next[0]) await q('insert into notifications (user_id, kind, message, href) values ($1, $2, $3, $4)', [b.author_id, 'patch', `"${b.title}" was affected by a data update and needs your review.`, `/games/${dataset.game}/builds/${b.slug}`])
  }
  return affected
}

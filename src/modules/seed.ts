import { evaluate, sanitizeConfig } from '@/core/engine'
import type { BuildConfig, GameDataset } from '@/core/types'
import type { Db } from '@/db/client'
import { getAdapter } from '@/games/registry'

export interface SeedBuild { game: string; slug: string; title: string; category: string; difficulty: number | null; summary: string; guide: string; config: BuildConfig; method: object }
export interface SeedGuide { game: string; slug: string; title: string; summary: string; stage: string; body: string }
/**
 * Publish the derived builds. An existing one becomes current again only when the search was
 * redone: the import has already recalculated it and decided whether it needs a review.
 * A platform build that is no longer in the list is deleted; community builds are never touched.
 */
export async function seedBuilds(db: Db, builds: SeedBuild[], datasets: Map<string, GameDataset>) {
  for (const b of builds) {
    const d = datasets.get(b.game), adapter = getAdapter(b.game)
    if (!d || !adapter) continue
    const config = sanitizeConfig(adapter, b.config), { issues, result } = evaluate(adapter, config, d.items, d.aux), error = issues.find((i) => i.level === 'error')
    if (error) throw new Error(`${b.game}/${b.slug}: ${error.message}`)
    await db.tx(async (q) => {
      // Never touch a community build that happens to use the same address.
      const [row] = await q<{ id: string }>(
        `insert into builds (game_slug, slug, title, summary, guide, category, difficulty, origin, visibility, config, metrics, method, version_id, adapter_version) select $1, $2, $3, $4, $5, $6, $7::int, 'platform', 'published', $8::text::jsonb, $9::text::jsonb, $10::text::jsonb, current_version_id, $11 from games where slug = $1
         on conflict (game_slug, slug) do update set title = excluded.title, summary = excluded.summary, guide = excluded.guide, category = excluded.category, difficulty = excluded.difficulty, config = excluded.config, method = excluded.method,
           metrics = case when (builds.config is distinct from excluded.config or builds.method is distinct from excluded.method) then excluded.metrics else builds.metrics end,
           version_id = case when (builds.config is distinct from excluded.config or builds.method is distinct from excluded.method) then excluded.version_id else builds.version_id end,
           adapter_version = case when (builds.config is distinct from excluded.config or builds.method is distinct from excluded.method) then excluded.adapter_version else builds.adapter_version end,
           freshness = case when (builds.config is distinct from excluded.config or builds.method is distinct from excluded.method) then 'current' else builds.freshness end,
           freshness_note = case when (builds.config is distinct from excluded.config or builds.method is distinct from excluded.method) then '' else builds.freshness_note end,
           updated_at = case when (builds.config is distinct from excluded.config or builds.method is distinct from excluded.method) then now() else builds.updated_at end where builds.origin = 'platform' returning id`,
        [b.game, b.slug, b.title, b.summary, b.guide, b.category, b.difficulty, JSON.stringify(config), JSON.stringify(result.metrics), JSON.stringify(b.method), adapter.adapterVersion])
      if (!row) return
      await q('delete from build_items where build_id = $1', [row.id])
      await q(`insert into build_items (build_id, slot, game_slug, item_id) select $1::text::uuid, key, $2, value from jsonb_each_text($3::text::jsonb) where value is not null`, [row.id, b.game, JSON.stringify(config.slots)])
    })
  }
  for (const game of new Set(builds.map((b) => b.game)))
    await db.system("delete from builds where origin = 'platform' and game_slug = $1 and slug <> all(select jsonb_array_elements_text($2::text::jsonb))", [game, JSON.stringify(builds.filter((b) => b.game === game).map((b) => b.slug))])
}
export async function seedGuides(db: Db, guides: SeedGuide[]) {
  for (const g of guides) await db.system(
    `insert into guides (game_slug, slug, title, summary, stage, body, published, version_id) select $1, $2, $3, $4, $5, $6, true, current_version_id from games where slug = $1
     on conflict (game_slug, slug) do update set title = excluded.title, summary = excluded.summary, stage = excluded.stage, body = excluded.body, version_id = excluded.version_id where guides.author_id is null`, [g.game, g.slug, g.title, g.summary, g.stage, g.body])
}

import type { Query } from '@/db/client'
import type { ItemChangeRow } from './items'

export interface GuideRow { game: string; gameName: string; slug: string; title: string; summary: string; stage: 'fundamentals' | 'early' | 'mid' | 'endgame'; body: string; version: string | null; updatedAt: Date; published: boolean }
const GUIDE = `select x.game_slug as game, g.name as "gameName", x.slug, x.title, x.summary, x.stage, x.body, x.published, v.label as version, x.updated_at as "updatedAt" from guides x join games g on g.slug = x.game_slug left join game_versions v on v.id = x.version_id`
export const listGuides = (q: Query, game = '') => q<GuideRow>(`${GUIDE} where x.published and ($1 = '' or x.game_slug = $1) order by g.position, array_position(array['fundamentals','early','mid','endgame'], x.stage), x.title`, [game])
export const getGuide = async (q: Query, game: string, slug: string) => (await q<GuideRow>(`${GUIDE} where x.published and x.game_slug = $1 and x.slug = $2`, [game, slug]))[0] ?? null

export interface VersionRow { id: number; label: string; at: Date; adapter: string; added: number; removed: number; changed: number }
export const listVersions = (q: Query, game: string) => q<VersionRow>(
  `select v.id::int as id, v.label, v.created_at as at, v.adapter_version as adapter, count(*) filter (where c.change = 'added')::int as added, count(*) filter (where c.change = 'removed')::int as removed, count(*) filter (where c.change = 'changed')::int as changed
   from game_versions v left join item_changes c on c.version_id = v.id where v.game_slug = $1 group by v.id order by v.id desc limit 30`, [game])
export const listChanges = (q: Query, game: string, versionId: number) => q<ItemChangeRow>(
  `select c.change, c.item_id as "itemId", c.item_name as "itemName", c.fields, v.label as version, c.created_at as at from item_changes c join game_versions v on v.id = c.version_id where c.game_slug = $1 and c.version_id = $2::int order by c.change, c.item_name limit 300`, [game, versionId])
export const affectedBuilds = (q: Query, game: string) => q<{ slug: string; title: string; freshness: string; note: string }>(
  `select slug, title, freshness, freshness_note as note from builds where game_slug = $1 and visibility = 'published' and freshness in ('awaiting_review', 'possibly_outdated', 'outdated') order by title limit 50`, [game])

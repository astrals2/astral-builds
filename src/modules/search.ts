import { matcher } from '@/core/trigram'
import type { Db, Query } from '@/db/client'
import { readNames } from './item-store'

export interface SearchHit { type: 'game' | 'build' | 'item' | 'guide' | 'creator'; title: string; detail: string; href: string }
interface Scored extends SearchHit { score: number }
/** Item names are not in a table of their own, so they are compared here, with the same measures. */
async function itemHits(q: Query, term: string, limit: number, game: string): Promise<Scored[]> {
  const low = term.toLowerCase(), close = matcher(term), hits: { game: string; id: string; kind: string; name: string; score: number }[] = [], lists = await readNames(q, game)
  for (const { game, list } of lists) for (const i of list) {
    const inside = i.low.includes(low)
    if (!inside && !close.near(i.folded, 0.3)) continue
    const score = i.low === low ? 1.4 : Math.max(inside ? 0.95 - i.name.length / 400 : 0, close.similarity(i.name))
    if (score > 0.3) hits.push({ game, id: i.id, kind: i.kind, name: i.name, score })
  }
  const best = hits.sort((a, b) => b.score - a.score || a.name.length - b.name.length).slice(0, limit)
  if (!best.length) return []
  const names = new Map((await q<{ slug: string; name: string }>('select slug, name from games')).map((g) => [g.slug, g.name]))
  return best.map((h) => ({ type: 'item', title: h.name, detail: `${names.get(h.game)} · ${h.kind}`, href: `/games/${h.game}/items/${h.id}`, score: h.score }))
}
/** Substring first, then trigram similarity for typos. Aliases cover abbreviations and localised names. */
export async function search(db: Db, raw: string, limit = 20, game = ''): Promise<SearchHit[]> {
  const term = raw.trim().slice(0, 80)
  if (term.length < 2) return []
  const like = `%${term.replace(/[\\%_]/g, '\\$&')}%`
  const hits = await db.as(null, async (q) => [...await itemHits(q, term, limit, game), ...await q<Scored>(
    `select type, title, detail, href, score::float8 as score from (
      select 'game' as type, g.name as title, g.section as detail, '/games/' || g.slug as href,
        greatest(word_similarity($1, g.name), case when lower($1) = any(g.aliases) then 1.5 when g.name ilike $2 then 1.1 else 0 end) + 0.3 as score from games g
        where $4 = '' and g.current_version_id is not null and (g.name ilike $2 or word_similarity($1, g.name) > 0.5 or lower($1) = any(g.aliases))
      union all select 'build', b.title, g.name, '/games/' || b.game_slug || '/builds/' || b.slug, greatest(word_similarity($1, b.title), case when b.title ilike $2 then 1.05 else 0 end) + 0.1
        from builds b join games g on g.slug = b.game_slug where b.visibility = 'published' and ($4 = '' or b.game_slug = $4) and (b.title ilike $2 or word_similarity($1, b.title) > 0.5)
      union all select 'guide', x.title, g.name, '/games/' || x.game_slug || '/guides/' || x.slug, greatest(word_similarity($1, x.title), 0.6)
        from guides x join games g on g.slug = x.game_slug where x.published and ($4 = '' or x.game_slug = $4) and (x.title ilike $2 or word_similarity($1, x.title) > 0.5)
      union all select 'creator', p.display_name, '@' || p.handle, '/creators/' || p.handle, word_similarity($1, p.handle)
        from profiles p where $4 = '' and (p.handle ilike $2 or p.display_name ilike $2)
    ) hits order by score desc, length(title), title limit $3::int`, [term, like, limit, game])])
  return hits.sort((a, b) => b.score - a.score || a.title.length - b.title.length || (a.title < b.title ? -1 : 1)).slice(0, limit).map(({ type, title, detail, href }) => ({ type, title, detail, href }))
}

import type { Db } from '@/db/client'

export interface SearchHit { type: 'game' | 'build' | 'item' | 'guide' | 'creator'; title: string; detail: string; href: string }
/** Substring first, then trigram similarity for typos. Aliases cover abbreviations and localised names. */
export async function search(db: Db, raw: string, limit = 20, game = ''): Promise<SearchHit[]> {
  const term = raw.trim().slice(0, 80)
  if (term.length < 2) return []
  const like = `%${term.replace(/[\\%_]/g, '\\$&')}%`
  return db.as(null, (q) => q<SearchHit>(
    `select type, title, detail, href from (
      select 'game' as type, g.name as title, g.section as detail, '/games/' || g.slug as href,
        greatest(word_similarity($1, g.name), case when lower($1) = any(g.aliases) then 1.5 when g.name ilike $2 then 1.1 else 0 end) + 0.3 as score from games g
        where $4 = '' and (g.name ilike $2 or word_similarity($1, g.name) > 0.5 or lower($1) = any(g.aliases))
      union all select 'build', b.title, g.name, '/games/' || b.game_slug || '/builds/' || b.slug, greatest(word_similarity($1, b.title), case when b.title ilike $2 then 1.05 else 0 end) + 0.1
        from builds b join games g on g.slug = b.game_slug where b.visibility = 'published' and ($4 = '' or b.game_slug = $4) and (b.title ilike $2 or word_similarity($1, b.title) > 0.5)
      union all select 'guide', x.title, g.name, '/games/' || x.game_slug || '/guides/' || x.slug, greatest(word_similarity($1, x.title), 0.6)
        from guides x join games g on g.slug = x.game_slug where x.published and ($4 = '' or x.game_slug = $4) and (x.title ilike $2 or word_similarity($1, x.title) > 0.5)
      union all select 'creator', p.display_name, '@' || p.handle, '/creators/' || p.handle, word_similarity($1, p.handle)
        from profiles p where $4 = '' and (p.handle ilike $2 or p.display_name ilike $2)
      union all (select 'item', i.name, g.name || ' · ' || i.kind, '/games/' || i.game_slug || '/items/' || i.id, case when lower(i.name) = lower($1) then 1.4 else greatest(similarity($1, i.name), case when i.name ilike $2 then 0.95 - length(i.name) / 400.0 else 0 end) end
        from items i join games g on g.slug = i.game_slug where not i.removed and ($4 = '' or i.game_slug = $4) and (i.name ilike $2 or i.name % $1) limit 400)
    ) hits order by score desc, length(title), title limit $3::int`, [term, like, limit, game]))
}

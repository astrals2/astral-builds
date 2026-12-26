import { fold, matcher } from '@/core/trigram'
import type { Db } from '@/db/client'
import { optional } from '@/db/optional'
import { catalog } from '@/games/catalog'
import { catalogueIndex, itemNames } from './catalogue'
import { listGuides } from './content'
import { listGames } from './items'
import { publicBuilds } from './public-builds'

export interface SearchHit { type: 'game' | 'build' | 'item' | 'guide' | 'creator'; title: string; detail: string; href: string }
interface Scored extends SearchHit { score: number }

/** Lowercase and folded names, worked out once for each game. */
const folded = new WeakMap<[string, string, string][], { low: string; fold: string }[]>()
function itemHits(term: string, limit: number, game: string): Scored[] {
  const low = term.toLowerCase(), close = matcher(term), hits: { game: string; id: string; kind: string; name: string; score: number }[] = []
  for (const slug of game ? [game] : Object.keys(catalogueIndex().games)) {
    const list = itemNames(slug)
    let ready = folded.get(list)
    if (!ready) folded.set(list, (ready = list.map(([, , name]) => ({ low: name.toLowerCase(), fold: fold(name) }))))
    for (let n = 0; n < list.length; n++) {
      const [id, kind, name] = list[n]!, inside = ready[n]!.low.includes(low)
      if (!inside && !close.near(ready[n]!.fold, 0.3)) continue
      const score = ready[n]!.low === low ? 1.4 : Math.max(inside ? 0.95 - name.length / 400 : 0, close.similarity(name))
      if (score > 0.3) hits.push({ game: slug, id, kind, name, score })
    }
  }
  const names = new Map(catalog.map((g) => [g.slug, g.name]))
  return hits.sort((a, b) => b.score - a.score || a.name.length - b.name.length).slice(0, limit)
    .map((h) => ({ type: 'item', title: h.name, detail: `${names.get(h.game)} · ${h.kind}`, href: `/games/${h.game}/items/${h.id}`, score: h.score }))
}
/** Substring first, then trigram similarity for typos. Aliases cover abbreviations and localised names. */
export async function search(db: Db, raw: string, limit = 20, game = ''): Promise<SearchHit[]> {
  const term = raw.trim().slice(0, 80)
  if (term.length < 2) return []
  const low = term.toLowerCase(), close = matcher(term), has = (s: string) => s.toLowerCase().includes(low)
  /** The score for a title, or null when it is not close enough to show. */
  const title = (text: string) => { const inside = has(text), near = close.wordSimilarity(text, inside ? 0 : 0.5); return inside || near > 0.5 ? { inside, near } : null }
  const hits = itemHits(term, limit, game)
  if (!game) for (const g of listGames()) {
    const alias = catalog[g.position - 1]!.aliases.includes(low), inside = has(g.name), near = close.wordSimilarity(g.name)
    if (g.versionId && (inside || alias || near > 0.5)) hits.push({ type: 'game', title: g.name, detail: g.section, href: `/games/${g.slug}`, score: Math.max(near, alias ? 1.5 : inside ? 1.1 : 0) + 0.3 })
  }
  for (const b of await publicBuilds(db, game)) {
    const m = title(b.title)
    if (m) hits.push({ type: 'build', title: b.title, detail: b.gameName, href: `/games/${b.game}/builds/${b.slug}`, score: Math.max(m.near, m.inside ? 1.05 : 0) + 0.1 })
  }
  for (const g of await listGuides(db, game)) {
    const m = title(g.title)
    if (m) hits.push({ type: 'guide', title: g.title, detail: g.gameName, href: `/games/${g.game}/guides/${g.slug}`, score: Math.max(m.near, 0.6) })
  }
  if (!game) {
    const like = `%${term.replace(/[\\%_]/g, '\\$&')}%`
    const people = await optional(() => db.as(null, (q) => q<{ name: string; handle: string }>('select display_name as name, handle from profiles where handle ilike $1 or display_name ilike $1 limit $2::int', [like, limit])), [])
    for (const p of people) hits.push({ type: 'creator', title: p.name, detail: `@${p.handle}`, href: `/creators/${p.handle}`, score: close.wordSimilarity(p.handle) })
  }
  return hits.sort((a, b) => b.score - a.score || a.title.length - b.title.length || (a.title < b.title ? -1 : 1)).slice(0, limit).map(({ type, title, detail, href }) => ({ type, title, detail, href }))
}

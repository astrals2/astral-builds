import 'server-only'
import type { Choice } from '@/components/compare'
import { optional } from '@/db/optional'
import { writtenBuild } from '@/modules/catalogue'
import { publicBuilds } from '@/modules/public-builds'
import { getDb } from './db'

/** Every published build of a game, plus the visitor's own drafts. Builds with a rated difficulty come first. */
export async function choices(userId: string | null, game: string): Promise<Choice[]> {
  const db = await getDb()
  const drafts = userId ? await optional(() => db.as(userId, (q) => q<Choice & { difficulty: number | null }>(`select slug, title, config, difficulty from builds where game_slug = $1 and author_id = app_uid() and visibility <> 'published'`, [game])), []) : []
  const open = (await publicBuilds(db, game)).map((b) => ({ slug: b.slug, title: b.title, config: b.config, difficulty: writtenBuild(game, b.slug)?.difficulty ?? b.difficulty }))
  return [...open, ...drafts].sort((a, b) => (a.difficulty ?? 9) - (b.difficulty ?? 9) || a.title.localeCompare(b.title, 'en')).map(({ slug, title, config }) => ({ slug, title, config }))
}

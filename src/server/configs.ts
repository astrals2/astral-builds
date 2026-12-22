import 'server-only'
import type { Choice } from '@/components/compare'
import { getDb } from './db'
/** Every published build of a game, plus the visitor's own drafts. Hand-written builds (the rated-difficulty ones) come first. */
export const choices = async (userId: string | null, game: string): Promise<Choice[]> => (await getDb()).as(userId, (q) => q<Choice>(`select slug, title, config from builds where game_slug = $1 and (visibility = 'published' or author_id = app_uid()) order by difficulty nulls last, title`, [game]))

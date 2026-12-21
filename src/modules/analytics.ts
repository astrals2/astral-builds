import type { Db } from '@/db/client'

const EVENTS = new Set(['game_view', 'build_view', 'item_view', 'search', 'search_empty', 'simulate', 'compare', 'optimize', 'signup'])
/** Adds one to a daily total. Nothing about the visitor is recorded, so no consent banner is needed. */
export async function count(db: Db, event: string, subject = '') {
  if (!EVENTS.has(event)) return
  await db.system('insert into daily_events (day, event, subject) values (current_date, $1, $2) on conflict (day, event, subject) do update set count = daily_events.count + 1', [event, subject.slice(0, 80).toLowerCase()]).catch(() => undefined)
}

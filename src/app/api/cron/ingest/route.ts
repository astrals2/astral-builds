import { createHash, timingSafeEqual } from 'node:crypto'
import { revalidatePath, revalidateTag } from 'next/cache'
import { applyDataset } from '@/modules/ingestion'
import { getDb } from '@/server/db'
import { gameTag, SHARED_PAGES } from '@/server/page'
import type { GameDataset } from '@/core/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 300
const hash = (s: string) => createHash('sha256').update(s).digest()
/**
 * Publishes the reviewed files in data/games. Fetching from sources happens in CI, which opens
 * a pull request, so new outside data always gets a human review before it reaches this point.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || !timingSafeEqual(hash(req.headers.get('authorization') ?? ''), hash(`Bearer ${secret}`))) return new Response(null, { status: 401 })
  const { readdir, readFile } = await import('node:fs/promises'), { join } = await import('node:path'), dir = join(process.cwd(), 'data', 'games'), db = await getDb(), out: Record<string, unknown> = {}
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.json'))) {
    try { out[f] = await applyDataset(db, JSON.parse(await readFile(join(dir, f), 'utf8')) as GameDataset) } catch (e) { console.error('ingest failed', f, e); out[f] = { status: 'error' } }
  }
  // Builds and data can also arrive through a script, so ask the database what changed since the last run.
  const changed = await db.system<{ slug: string }>(`select g.slug from games g where g.updated_at > now() - interval '8 days' or exists (select 1 from builds b where b.game_slug = g.slug and b.updated_at > now() - interval '8 days')`)
  for (const { slug } of changed) revalidateTag(gameTag(slug), { expire: 0 })
  if (changed.length) for (const page of SHARED_PAGES) revalidatePath(page, 'page')
  return Response.json(out)
}

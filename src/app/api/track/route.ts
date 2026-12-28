import { z } from 'zod'
import { optional, unavailable } from '@/db/optional'
import { count } from '@/modules/analytics'
import { hitLimit } from '@/modules/rate-limit'
import { getDb } from '@/server/db'
import { sameOrigin, visitorKey } from '@/server/session'

const body = z.object({ event: z.enum(['game_view', 'build_view', 'item_view', 'simulate', 'compare', 'optimize']), subject: z.string().regex(/^[a-z0-9/_-]{0,80}$/) })
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 })
  // Counting is never worth a database that is switched off or not answering.
  if (process.env.NEXT_PUBLIC_ANALYTICS === 'off' || unavailable()) return new Response(null, { status: 204 })
  const parsed = body.safeParse(await req.json().catch(() => null)), db = await getDb()
  if (!parsed.success) return new Response(null, { status: 400 })
  const key = `track:${await visitorKey(req.headers)}`
  if (await optional(() => hitLimit(db, key, 60, 60), false)) await count(db, parsed.data.event, parsed.data.subject)
  return new Response(null, { status: 204 })
}

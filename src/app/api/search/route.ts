import { NextResponse, type NextRequest } from 'next/server'
import { optional } from '@/db/optional'
import { count } from '@/modules/analytics'
import { hitLimit } from '@/modules/rate-limit'
import { search } from '@/modules/search'
import { getDb } from '@/server/db'
import { visitorKey } from '@/server/session'

export async function GET(req: NextRequest) {
  const db = await getDb(), q = req.nextUrl.searchParams.get('q') ?? ''
  const key = `search:${await visitorKey(req.headers)}`
  if (!(await optional(() => hitLimit(db, key, 120, 60), true))) return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'retry-after': '60' } })
  const hits = await search(db, q, 12)
  if (!hits.length && q.trim().length > 2) await count(db, 'search_empty')
  return NextResponse.json(hits, { headers: { 'cache-control': 'public, max-age=60, s-maxage=300' } })
}

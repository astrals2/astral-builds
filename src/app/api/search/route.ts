import { NextResponse, type NextRequest } from 'next/server'
import { count } from '@/modules/analytics'
import { hitLimit } from '@/modules/rate-limit'
import { search } from '@/modules/search'
import { getDb } from '@/server/db'
import { visitorKey } from '@/server/session'

export async function GET(req: NextRequest) {
  const db = await getDb(), q = req.nextUrl.searchParams.get('q') ?? ''
  if (!(await hitLimit(db, `search:${await visitorKey(req.headers)}`, 120, 60))) return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'retry-after': '60' } })
  const hits = await search(db, q, 12)
  if (!hits.length && q.trim().length > 2) await count(db, 'search_empty')
  return NextResponse.json(hits, { headers: { 'cache-control': 'public, max-age=60' } })
}

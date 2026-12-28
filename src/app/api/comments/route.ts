import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { optional, unavailable } from '@/db/optional'
import { listComments } from '@/modules/community'
import { getDb } from '@/server/db'
import { currentUser } from '@/server/session'

export async function GET(req: NextRequest) {
  const id = z.uuid().safeParse(req.nextUrl.searchParams.get('build'))
  if (!id.success) return NextResponse.json({ error: 'Unknown build' }, { status: 400 })
  const headers = { 'cache-control': 'private, no-store' }
  if (unavailable()) return NextResponse.json([], { headers })
  return NextResponse.json(await optional(async () => listComments(await getDb(), (await currentUser())?.id ?? null, id.data), []), { headers })
}

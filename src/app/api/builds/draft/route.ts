import { NextResponse, type NextRequest } from 'next/server'
import { getBuild } from '@/modules/builds'
import { getDb } from '@/server/db'
import { currentUser } from '@/server/session'
export async function GET(req: NextRequest) {
  const user = await currentUser(), q = req.nextUrl.searchParams, b = user && (await getBuild(await getDb(), user.id, q.get('game') ?? '', q.get('slug') ?? ''))
  return NextResponse.json(b ? { id: b.id, title: b.title, visibility: b.visibility, note: b.freshnessNote } : null, { status: b ? 200 : 404, headers: { 'cache-control': 'private, no-store' } })
}

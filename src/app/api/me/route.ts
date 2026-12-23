import { NextResponse, type NextRequest } from 'next/server'
import { getProfile, unreadCount } from '@/modules/community'
import { exportData } from '@/modules/export'
import { getDb } from '@/server/db'
import { currentUser, keepSignedIn } from '@/server/session'

const headers = { 'cache-control': 'private, no-store' }
export async function GET(req: NextRequest) {
  const user = await currentUser(), db = await getDb(), q = req.nextUrl.searchParams, handle = q.get('following')
  if (!user) return NextResponse.json({ user: null, unread: 0 }, { headers })
  await keepSignedIn()
  if (q.get('export')) return NextResponse.json(await exportData(db, user), { headers: { ...headers, 'content-disposition': 'attachment; filename="astral-builds-data.json"' } })
  return NextResponse.json({ user, unread: await unreadCount(db, user), ...(handle && { following: (await getProfile(db, user.id, handle))?.following ?? false }) }, { headers })
}

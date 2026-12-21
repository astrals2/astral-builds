import { NextResponse } from 'next/server'
import { z } from 'zod'
import { myBuildState } from '@/modules/community'
import { getDb } from '@/server/db'
import { currentUser } from '@/server/session'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id), user = await currentUser()
  if (!id.success || !user) return NextResponse.json(null, { status: id.success ? 401 : 400 })
  return NextResponse.json(await myBuildState(await getDb(), user, id.data), { headers: { 'cache-control': 'private, no-store' } })
}

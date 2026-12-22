import { NextResponse, type NextRequest } from 'next/server'
import { itemImages } from '@/assets'
import { getAdapter } from '@/games/registry'
import { getAux, getGame, itemsByKinds } from '@/modules/items'
import { pub } from '@/server/db'

/** Everything the calculator needs, so it can run in the browser. Descriptions stay on the item pages. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ game: string }> }) {
  const { game } = await params, adapter = getAdapter(game)
  if (!adapter) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { version, body } = await pub(async (q) => ({ version: (await getGame(q, game))?.versionId, body: { items: (await itemsByKinds(q, game, Object.keys(adapter.kinds))).map(({ description: _d, acquisition: _a, sourceUrl: _s, ...i }) => i), aux: await getAux(q, game) } }))
  const pinned = version != null && req.nextUrl.searchParams.get('v') === String(version)
  return NextResponse.json({ ...body, images: await itemImages(game) }, { headers: { 'cache-control': pinned ? 'public, max-age=31536000, immutable' : 'public, max-age=60' } })
}

import { ImageResponse } from 'next/og'
import { formatValue } from '@/core/engine'
import { unavailable } from '@/db/optional'
import { getAdapter } from '@/games/registry'
import { writtenBuild } from '@/modules/catalogue'
import { getBuild } from '@/modules/builds'
import { getDb } from '@/server/db'

/** The picture shown when a build is shared: one for all languages, drawn on first request and kept by the CDN. Its address carries the revision. */
export async function GET(_: Request, { params }: { params: Promise<{ game: string; slug: string }> }) {
  const { game, slug } = await params, b = await getBuild(await getDb(), null, game, slug), a = getAdapter(game)
  if (!b && unavailable() && !writtenBuild(game, slug)) return new Response(null, { status: 503, headers: { 'cache-control': 'no-store', 'retry-after': '3600' } })
  if (!b || !a) return new Response('Not found', { status: 404 })
  const m = a.metrics.find((x) => (b.method ? x.id === b.method.objective : x.objective && b.metrics[x.id]))
  return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#0f1c21', color: '#eaf0f2' }}><div style={{ display: 'flex', fontSize: 34, color: '#b0bfc5' }}>{b.gameName}</div><div style={{ display: 'flex', fontSize: 72, fontWeight: 700, lineHeight: 1.1 }}>{b.title}</div><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 38 }}><span>{m ? `${m.label}: ${formatValue(b.metrics[m.id], m.format)}` : ''}</span><span style={{ color: '#f4735a' }}>Astral Builds</span></div></div>,
    { width: 1200, height: 630, headers: { 'cache-control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000' } })
}

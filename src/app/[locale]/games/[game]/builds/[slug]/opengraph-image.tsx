import { ImageResponse } from 'next/og'
import { formatValue } from '@/core/engine'
import { getAdapter } from '@/games/registry'
import { getBuild } from '@/modules/builds'
import { getDb } from '@/server/db'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export default async function Image({ params }: { params: Promise<{ game: string; slug: string }> }) {
  const { game, slug } = await params, b = await getBuild(await getDb(), null, game, slug), a = getAdapter(game), m = b && a?.metrics.find((x) => (b.method ? x.id === b.method.objective : x.objective && b.metrics[x.id]))
  return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#0f1c21', color: '#eaf0f2' }}><div style={{ display: 'flex', fontSize: 34, color: '#b0bfc5' }}>{b?.gameName ?? 'Astral Builds'}</div><div style={{ display: 'flex', fontSize: 72, fontWeight: 700, lineHeight: 1.1 }}>{b?.title ?? 'Astral Builds'}</div><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 38 }}><span>{b && m ? `${m.label}: ${formatValue(b.metrics[m.id], m.format)}` : ''}</span><span style={{ color: '#f4735a' }}>Astral Builds</span></div></div>, size)
}

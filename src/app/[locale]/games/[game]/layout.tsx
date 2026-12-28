import { gameArt } from '@/assets'
import { Art } from '@/components/art'
import Link from '@/components/link'
import type { CSSProperties, ReactNode } from 'react'
import { GameNav } from '@/components/game-nav'
import { Note, Status } from '@/components/ui'
import { gameOr404, loc, type Params } from '@/server/page'

export default async function GameLayout({ children, params }: { children: ReactNode; params: Params<'game'> }) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game)
  const art = gameArt(g.slug)
  // An item with no picture of its own shows its game behind the glyph. The address comes from our own tables.
  const backdrop = art ? ({ '--game-art': `url("${art.capsule}")` } as CSSProperties) : undefined
  return <div className="contents" style={backdrop}><div className="banner"><Art gameName={g.name} className="hero-art" eager src={art?.banner ?? art?.hero ?? art?.capsule} /><div className="banner-copy"><Link href={t.href(`/games/${g.slug}`)} className="text-xl font-bold no-underline" style={{ fontStretch: '112%' }}>{g.name}</Link><Status t={t} s={g.status} />{g.version && <span className="muted text-sm">{t('Data: {version}', { version: g.version })}</span>}</div></div>
    {g.versionId && <GameNav game={g.slug} />}{g.status === 'in_development' && <div className="mb-6"><Note tone="warn">{t.any(g.note)}</Note></div>}{children}</div>
}

export const generateStaticParams = () => []

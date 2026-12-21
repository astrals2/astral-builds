import Link from 'next/link'
import type { ReactNode } from 'react'
import { GameNav } from '@/components/game-nav'
import { Note, Status } from '@/components/ui'
import { gameOr404, loc, type Params } from '@/server/page'

export default async function GameLayout({ children, params }: { children: ReactNode; params: Params<'game'> }) {
  const p = await params, t = loc(p.locale), g = await gameOr404(p.game)
  return <><div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1"><Link href={t.href(`/games/${g.slug}`)} className="text-xl font-bold no-underline" style={{ fontStretch: '112%' }}>{g.name}</Link><Status t={t} s={g.status} />{g.version && <span className="muted text-sm">{t('Data: {version}', { version: g.version })}</span>}</div>
    {g.versionId && <GameNav game={g.slug} />}{g.status === 'in_development' && <div className="mb-6"><Note tone="warn">{t.any(g.note)}</Note></div>}{children}</>
}

export const generateStaticParams = () => []

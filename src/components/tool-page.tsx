import { gameArt } from '@/assets'
import type { CSSProperties } from 'react'
import Link from '@/components/link'
import type { ReactNode } from 'react'
import type { T } from '@/lib/i18n'
import { Crumbs, Empty } from './ui'
export const ToolPage = ({ t, game, title, intro, children }: { t: T; game: { slug: string; name: string }; title: string; intro: string; children: ReactNode }) => {
  const art = gameArt(game.slug)
  const banner = art?.banner ?? art?.hero ?? art?.capsule
  return <div className="tool-page" style={banner ? { '--backdrop': `url("${banner}")` } as CSSProperties : undefined}><div className="sr-only focus-within:not-sr-only"><Crumbs t={t} items={[[t('Games'), '/games'], [game.name, `/games/${game.slug}`], [title]]} /></div><h1>{title}</h1><p className="sr-only">{intro}</p>{children ?? <Empty title={t('There is no data for this game yet')} action={<Link className="btn" href={t.href('/games?status=available')}>{t('See available games')}</Link>} />}</div>
}

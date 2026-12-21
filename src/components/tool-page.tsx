import Link from 'next/link'
import type { ReactNode } from 'react'
import type { T } from '@/lib/i18n'
import { Crumbs, Empty } from './ui'
export const ToolPage = ({ t, game, title, intro, children }: { t: T; game: { slug: string; name: string }; title: string; intro: string; children: ReactNode }) => <><Crumbs t={t} items={[[t('Games'), '/games'], [game.name, `/games/${game.slug}`], [title]]} /><h1>{title}</h1><p className="muted mt-2 mb-7 max-w-[70ch]">{intro}</p>{children ?? <Empty title={t('There is no data for this game yet')} action={<Link className="btn" href={t.href('/games?status=available')}>{t('See available games')}</Link>} />}</>

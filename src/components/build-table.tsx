import { Star } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { getAdapter } from '@/games/registry'
import type { BuildCard } from '@/modules/builds'
import type { T } from '@/lib/i18n'
import { Freshness, Origin } from './ui'

export function BuildTable({ t, rows, showGame = true }: { t: T; rows: BuildCard[]; showGame?: boolean }) {
  return <div className="panel scroll-x"><table className="data">
    <thead><tr><th>{t('Build')}</th>{showGame && <th>{t('Game')}</th>}<th>{t('Category')}</th><th>{t('Origin')}</th><th>{t('Data status')}</th><th>{t('Rating')}</th><th>{t('Updated')}</th></tr></thead>
    <tbody>{rows.map((b) => <tr key={b.id}>
      <th scope="row" className="min-w-56"><Link className="link" href={t.href(`/games/${b.game}/builds/${b.slug}`)}>{b.title}</Link>{b.visibility !== 'published' && <span className="tag ms-2">{b.visibility === 'hidden' ? t('Hidden') : t('Draft')}</span>}{b.authorHandle && <span className="block text-sm font-normal"><Link className="muted hover:underline" href={t.href(`/creators/${b.authorHandle}`)}>@{b.authorHandle}</Link></span>}</th>
      {showGame && <td>{b.gameName}</td>}<td>{t.any(getAdapter(b.game)?.categories.find((c) => c.id === b.category)?.label ?? b.category)}</td>
      <td><Origin t={t} o={b.origin} /></td><td><Freshness t={t} f={b.freshness} /></td>
      <td className="whitespace-nowrap">{b.ratingCount ? <><Star weight="fill" className="mb-0.5 inline text-accent" aria-hidden /> {t.num(b.ratingAverage!)} <span className="muted">({b.ratingCount})</span></> : <span className="muted">{t('Not rated')}</span>}</td>
      <td className="whitespace-nowrap">{t.date(b.updatedAt)}</td>
    </tr>)}</tbody>
  </table></div>
}

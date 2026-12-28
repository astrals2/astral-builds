import { gameArt, itemImages } from '@/assets'
import { Art } from '@/components/art'
import { Star } from '@phosphor-icons/react/dist/ssr'
import Link from '@/components/link'
import { getAdapter } from '@/games/registry'
import type { BuildCard } from '@/modules/builds'
import type { T } from '@/lib/i18n'
import { Freshness, Origin } from './ui'

export async function BuildTable({ t, rows, showGame = true, personal = false }: { personal?: boolean; t: T; rows: BuildCard[]; showGame?: boolean }) {
  const images = new Map(await Promise.all([...new Set(rows.map((b) => b.game))].map(async (slug) => [slug, await itemImages(slug)] as const)))
  const equipment = (b: BuildCard) => <div className="loadout-strip" role="group" aria-label={t('Equipment')}>
    {b.preview?.map((item, i) =>
      <Link key={i} title={item.name} href={t.href(`/games/${b.game}/items/${item.id}`)}>
        <Art className="thumbnail" src={images.get(b.game)?.[item.id]} kind={item.kind} /><span className="sr-only">{item.name}</span>
      </Link>)}
    {!b.preview?.length && <span className="muted">{t('Empty')}</span>}
  </div>
  if (personal) return <div className="scroll-x"><table className="personal-builds">
    <thead><tr><th>{t('Build')}</th><th>{t('Equipment')}</th><th>{t('Data status')}</th><th>{t('Rating')}</th><th>{t('Updated')}</th></tr></thead>
    <tbody>{rows.map((b) => <tr key={b.id}>
      <th scope="row">
        <span className="game-name">{b.gameName}</span>
        <Link className="link block text-lg" href={t.href(`/games/${b.game}/builds/${b.slug}`)}>{b.title}</Link>
        <span className="muted text-sm">{t.any(getAdapter(b.game)?.categories.find((c) => c.id === b.category)?.label ?? b.category)}</span>
        {b.authorHandle && <Link className="muted ms-2 text-sm" href={t.href(`/creators/${b.authorHandle}`)}>@{b.authorHandle}</Link>}
      </th>
      <td>{equipment(b)}</td>
      <td><div className="flex flex-wrap gap-1">
        {b.visibility !== 'published' && <span className="tag">{b.visibility === 'hidden' ? t('Hidden') : t('Draft')}</span>}
        <Origin t={t} o={b.origin} /><Freshness t={t} f={b.freshness} />
      </div></td>
      <td>{b.ratingCount ? <>{t.num(b.ratingAverage!)} ({b.ratingCount})</> : t('Not rated')}</td>
      <td>{t.date(b.updatedAt)}</td>
    </tr>)}</tbody>
  </table></div>
  return <ul className="build-grid">{rows.map((b) => {
    const art = gameArt(b.game)
    return <li key={b.id} className="build-card">
      <div className="build-cover"><Art src={art?.banner ?? art?.hero ?? art?.capsule} gameName={b.gameName} /></div>
      <div className="flex flex-wrap items-center gap-2">
        {showGame && <span className="game-name">{b.gameName}</span>}
        <span className="tag">{t.any(getAdapter(b.game)?.categories.find((c) => c.id === b.category)?.label ?? b.category)}</span>
        {b.visibility !== 'published' && <span className="tag">{b.visibility === 'hidden' ? t('Hidden') : t('Draft')}</span>}
      </div>
      <h3><Link href={t.href(`/games/${b.game}/builds/${b.slug}`)}>{b.title}</Link></h3>
      {b.authorHandle && <Link className="link text-sm" href={t.href(`/creators/${b.authorHandle}`)}>@{b.authorHandle}</Link>}
      {equipment(b)}
      <div className="flex flex-wrap items-center gap-2"><Origin t={t} o={b.origin} /><Freshness t={t} f={b.freshness} /></div>
      <div className="muted flex flex-wrap justify-between gap-2 text-sm">
        <span>{b.ratingCount ? <><Star weight="fill" className="inline text-accent" aria-hidden /> {t.num(b.ratingAverage!)} ({b.ratingCount})</> : t('Not rated')}</span>
        <span>{t('Updated')} {t.date(b.updatedAt)}</span>
      </div>
    </li>
  })}</ul>
}

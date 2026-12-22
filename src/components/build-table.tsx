import { itemImages } from '@/assets'
import { Art } from '@/components/art'
import { getDb } from '@/server/db'
import { readNames } from '@/modules/item-store'
import type { BuildConfig } from '@/core/types'
import { Star } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { getAdapter } from '@/games/registry'
import type { BuildCard } from '@/modules/builds'
import type { T } from '@/lib/i18n'
import { Freshness, Origin } from './ui'

export async function BuildTable({ t, rows, showGame = true, viewer = null }: { t: T; viewer?: string | null; rows: BuildCard[]; showGame?: boolean }) {
  // BuildCard omits slots. Read only this page's configurations under RLS.
  const games = [...new Set(rows.map((b) => b.game))]
  const images = new Map(await Promise.all(games.map(async (slug) => [slug, await itemImages(slug)] as const)))
  const previews = await (await getDb()).as(viewer, async (q) => {
    const configs = await q<{ id: string; slots: BuildConfig['slots'] }>(
      "select id, config->'slots' as slots from builds where id::text in (select jsonb_array_elements_text($1::text::jsonb))",
      [JSON.stringify(rows.map((b) => b.id))])
    const slots = new Map(configs.map((x) => [x.id, x.slots]))
    const names = new Map<string, Map<string, { id: string; name: string; kind: string }>>()
    for (const game of games) {
      const [pack] = await readNames(q, game)
      names.set(game, new Map(pack?.list.map((i) => [i.id, i])))
    }
    return new Map(rows.map((b) => {
      const items = Object.values(slots.get(b.id) ?? {}).flatMap((id) => {
        const item = id && names.get(b.game)?.get(id)
        return item ? [item] : []
      })
      return [b.id, items.slice(0, 3)]
    }))
  })
  return <div className="panel scroll-x"><table className="data">
    <thead><tr><th>{t('Build')}</th>{showGame && <th>{t('Game')}</th>}<th>{t('Category')}</th><th>{t('Origin')}</th><th>{t('Data status')}</th><th>{t('Rating')}</th><th>{t('Updated')}</th></tr></thead>
    <tbody>{rows.map((b) => <tr key={b.id}>
      <th scope="row" className="min-w-56"><Link className="link" href={t.href(`/games/${b.game}/builds/${b.slug}`)}>{b.title}</Link>{b.visibility !== 'published' && <span className="tag ms-2">{b.visibility === 'hidden' ? t('Hidden') : t('Draft')}</span>}{b.authorHandle && <span className="block text-sm font-normal"><Link className="muted hover:underline" href={t.href(`/creators/${b.authorHandle}`)}>@{b.authorHandle}</Link></span>}
        <div className="preview">{previews.get(b.id)?.map((item, i) => <Link key={i} title={item.name} href={t.href(`/games/${b.game}/items/${item.id}`)}>
          <Art className="thumbnail" src={images.get(b.game)?.[item.id]} kind={item.kind} /><span className="line-clamp-2 wrap-anywhere">{item.name}</span>
        </Link>)}</div>
      </th>
      {showGame && <td>{b.gameName}</td>}<td>{t.any(getAdapter(b.game)?.categories.find((c) => c.id === b.category)?.label ?? b.category)}</td>
      <td><Origin t={t} o={b.origin} /></td><td><Freshness t={t} f={b.freshness} /></td>
      <td className="whitespace-nowrap">{b.ratingCount ? <><Star weight="fill" className="mb-0.5 inline text-accent" aria-hidden /> {t.num(b.ratingAverage!)} <span className="muted">({b.ratingCount})</span></> : <span className="muted">{t('Not rated')}</span>}</td>
      <td className="whitespace-nowrap">{t.date(b.updatedAt)}</td>
    </tr>)}</tbody>
  </table></div>
}

import Link from 'next/link'
import { Empty } from '@/components/ui'
import { configs } from '@/server/configs'
import { Compare } from '@/components/compare'
import { listBuilds } from '@/modules/builds'
import { getDb } from '@/server/db'
import { currentUser } from '@/server/session'
import { ToolPage } from '@/components/tool-page'
import { loc, meta, one, playable, type Params, type Search } from '@/server/page'
type P = { params: Params<'game'>; searchParams: Search }
export async function generateMetadata({ params }: P) { const p = await params, t = loc(p.locale), { game } = await playable(p.game); return meta(t, `/games/${p.game}/compare`, { title: `${t('Compare')} (${game.name})`, description: t('Put up to four builds side by side.'), index: game.status === 'available' }) }
export default async function Page({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), s = await searchParams, { game, versionId } = await playable(p.game)
  void one
  const { rows } = await listBuilds(await getDb(), (await currentUser())?.id ?? null, { game: p.game, sort: 'rating' }), choices = await configs(rows.map((r) => r.id)), initial = [s.b ?? []].flat()
  return <ToolPage t={t} game={game} title={t('Compare')} intro={t('Put up to four builds side by side.')}>{versionId && (choices.length ? <Compare game={p.game} version={versionId} choices={choices} initial={initial} /> : <Empty title={t('No builds yet')} action={<Link className="btn btn-main" href={t.href(`/games/${p.game}/builder`)}>{t('Create the first one')}</Link>} />)}</ToolPage>
}

export const dynamic = 'force-dynamic'

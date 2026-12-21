import { Optimizer } from '@/components/optimizer'
import { ToolPage } from '@/components/tool-page'
import { loc, meta, one, playable, type Params, type Search } from '@/server/page'
type P = { params: Params<'game'>; searchParams: Search }
export async function generateMetadata({ params }: P) { const p = await params, t = loc(p.locale), { game } = await playable(p.game); return meta(t, `/games/${p.game}/optimizer`, { title: `${t('Optimizer')} (${game.name})`, description: t('Let a search find the best setup for a goal, using only items you own if you like.'), index: game.status === 'available' }) }
export default async function Page({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), s = await searchParams, { game, versionId } = await playable(p.game)
  void s; void one
  return <ToolPage t={t} game={game} title={t('Optimizer')} intro={t('Let a search find the best setup for a goal, using only items you own if you like.')}>{versionId && <Optimizer game={p.game} version={versionId} />}</ToolPage>
}

export const dynamic = 'force-dynamic'

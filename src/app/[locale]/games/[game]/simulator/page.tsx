import { Workbench } from '@/components/workbench'
import { getBuild } from '@/modules/builds'
import { getDb } from '@/server/db'
import { ToolPage } from '@/components/tool-page'
import { loc, meta, one, playable, type Params, type Search } from '@/server/page'
type P = { params: Params<'game'>; searchParams: Search }
export async function generateMetadata({ params }: P) { const p = await params, t = loc(p.locale), { game } = await playable(p.game); return meta(t, `/games/${p.game}/simulator`, { title: t('{tool} for {game} Builds', { tool: t('Simulator'), game: game.name }), description: t('Change one thing and see what it does to the result.'), index: false }) }
export default async function Page({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), s = await searchParams, { game, versionId } = await playable(p.game)
  const from = one(s.from), b = from ? await getBuild(await getDb(), null, p.game, from) : null
  return <ToolPage t={t} game={game} title={t('Simulator')} intro={t('Change one thing and see what it does to the result.')}>{versionId && <Workbench key={from} game={p.game} version={versionId} mode="simulator" saved={b && { id: b.id, title: b.title, summary: '', guide: '', category: b.category, difficulty: null, visibility: b.visibility, config: b.config }} />}</ToolPage>
}

export const dynamic = 'force-dynamic'

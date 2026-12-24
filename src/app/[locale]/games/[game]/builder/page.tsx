import { Workbench } from '@/components/workbench'
import { getBuild } from '@/modules/builds'
import { getDb } from '@/server/db'
import { currentUser } from '@/server/session'
import { NoFade } from '@/components/no-fade'
import { ToolPage } from '@/components/tool-page'
import { gameImage, loc, meta, one, playable, type Params, type Search } from '@/server/page'
type P = { params: Params<'game'>; searchParams: Search }
export async function generateMetadata({ params }: P) { const p = await params, t = loc(p.locale), { game } = await playable(p.game); return meta(t, `/games/${p.game}/builder`, { title: t('{tool} for {game} Builds', { tool: t('Builder'), game: game.name }), description: `${game.name}: ${t('Put a build together and see every number as you go.')}`, index: game.status === 'available', image: gameImage(game.slug, game.name) }) }
export default async function Page({ params, searchParams }: P) {
  const p = await params, t = loc(p.locale), s = await searchParams, { game, versionId } = await playable(p.game)
  const user = await currentUser(), edit = one(s.edit), b = edit && user ? await getBuild(await getDb(), user.id, p.game, edit) : null, own = b && b.authorId === user?.id ? b : null
  return <ToolPage t={t} game={game} title={t('Builder')} intro={t('Put a build together and see every number as you go.')}>{versionId && <><NoFade /><Workbench key={edit} game={p.game} version={versionId} mode="builder" saved={own && { id: own.id, title: own.title, summary: own.summary, guide: own.guide, category: own.category, difficulty: own.difficulty, visibility: own.visibility, config: own.config }} /></>}</ToolPage>
}

export const dynamic = 'force-dynamic'

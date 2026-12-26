import { GuideList } from '@/components/guide-list'
import { Crumbs, Empty } from '@/components/ui'
import { listGuides } from '@/modules/content'
import { getDb } from '@/server/db'
import { gameImage, gameOr404, loc, meta, type Params } from '@/server/page'
type P = { params: Params<'game'> }
export async function generateMetadata({ params }: P) { const p = await params, t = loc(p.locale), g = await gameOr404(p.game); return meta(t, `/games/${g.slug}/guides`, { title: t('{game} guides', { game: g.name }), description: t('Short guides whose numbers come from the same formulas as the simulator.'), image: gameImage(g.slug, g.name), index: g.status === 'available' && (await listGuides(await getDb(), g.slug)).length > 0 }) }
export default async function Guides({ params }: P) { const p = await params, t = loc(p.locale), g = await gameOr404(p.game), rows = await listGuides(await getDb(), g.slug); return <><Crumbs t={t} items={[[t('Games'), '/games'], [g.name, `/games/${g.slug}`], [t('Guides')]]} /><h1>{t('{game} guides', { game: g.name })}</h1>{rows.length ? <GuideList t={t} rows={rows} /> : <div className="mt-6"><Empty title={t('No guides yet')}>{t('We publish a guide when we can back its numbers with data.')}</Empty></div>}</> }

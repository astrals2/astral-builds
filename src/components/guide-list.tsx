import { gameArt } from '@/assets'
import { Art } from './art'
import Link from '@/components/link'
import type { T } from '@/lib/i18n'
import type { GuideRow } from '@/modules/content'
export const STAGE = { fundamentals: 'Fundamentals', early: 'Early game', mid: 'Mid game', endgame: 'Endgame' } as const
export const GuideList = ({ t, rows, showGame }: { t: T; rows: GuideRow[]; showGame?: boolean }) => <ul className="guide-grid mt-6">{rows.map((g) => <li key={g.game + g.slug} className="guide-entry"><Art className="guide-cover" src={gameArt(g.game)?.capsule} gameName={g.gameName} /><div><Link className="link text-lg font-semibold" href={t.href(`/games/${g.game}/guides/${g.slug}`)}>{g.title}</Link><p>{g.summary}</p><p className="muted text-sm">{[showGame && g.gameName, t(STAGE[g.stage]), t.date(g.updatedAt)].filter(Boolean).join(' · ')}</p></div></li>)}</ul>

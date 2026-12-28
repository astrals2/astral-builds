import Link from '@/components/link'
import { gameArt } from '@/assets'
import type { T } from '@/lib/i18n'
import type { GameRow } from '@/modules/items'
import { Art } from './art'
import { Status } from './ui'

export function coverOrder(g: GameRow) {
  return (g.status === 'available' ? 0 : 2) + (gameArt(g.slug) ? 0 : 1)
}

export function GameCover({ game: g, t, eager }: { game: GameRow; t: T; eager?: boolean }) {
  const capsule = gameArt(g.slug)?.capsule
  return <li className={capsule ? 'cover panel' : 'cover cover-quiet'}>
    {capsule && <Art gameName={g.name} src={capsule} className="capsule" eager={eager} />}
    <div className="cover-info flex flex-1 flex-col items-start gap-2 p-3 wrap-anywhere">
      <h3><Link href={t.href(`/games/${g.slug}`)}>{g.name}</Link></h3>
      <Status t={t} s={g.status} />
      <p className="muted text-sm">{g.version ?? t.any(g.note)}</p>
      <span className="muted mt-auto border-t pt-2 text-sm tabular-nums">{t('{items} items, {builds} builds', { items: t.num(g.items), builds: g.builds })}</span>
    </div>
  </li>
}

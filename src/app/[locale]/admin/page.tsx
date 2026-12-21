import { notFound } from 'next/navigation'
import { AddGame, GameStatusForm, GuideForm, ImportData, UserRow } from '@/components/admin'
import { can, overview } from '@/modules/admin'
import { listGames } from '@/modules/items'
import { getDb, pub } from '@/server/db'
import { loc, requireUser, type Params } from '@/server/page'
export const metadata = { title: 'Administration', robots: { index: false } }
export default async function Admin({ params }: { params: Params }) {
  const t = loc((await params).locale), user = await requireUser(t, '/admin')
  if (!can(user, 'contributor')) notFound()
  const games = await pub(listGames), withData = games.filter((g) => g.versionId), guides = <section><h2 className="mb-2">{t('Write a guide')}</h2><p className="muted mb-3">{t('Using an existing address replaces that guide.')}</p><GuideForm games={withData} canPublish={can(user, 'moderator')} /></section>
  if (!can(user, 'admin')) return <><h1 className="mb-6">{t('Administration')}</h1>{guides}</>
  const o = await overview(await getDb(), user), c = o.counts
  return <><h1>{t('Administration')}</h1><p className="mt-2 tabular-nums">{t('{users} accounts, {builds} published builds, {items} items, {reports} open reports', { users: c.users, builds: c.builds, items: t.num(c.items), reports: c.reports })}</p>
    <div className="mt-8 flex flex-col gap-10">
      <section><h2 className="mb-3">{t('Games')}</h2><div className="flex flex-col gap-4"><GameStatusForm games={games} /><AddGame sections={[...new Set(games.map((g) => g.section))]} /></div></section>
      <section><h2 className="mb-2">{t('Import data')}</h2><p className="muted mb-3 max-w-[70ch]">{t('The file is validated, compared with the current data and applied in one step. Every build is recalculated.')}</p><ImportData />
        <div className="panel scroll-x mt-4"><table className="data"><thead><tr><th>{t('Game')}</th><th>{t('Result')}</th><th>{t('Version')}</th><th className="num">+ − ~</th><th className="num">{t('Builds affected')}</th><th>{t('Date')}</th></tr></thead><tbody>{o.jobs.map((j) => <tr key={j.id}><th scope="row">{j.game}</th><td>{j.status}</td><td>{j.message}</td><td className="num">{j.added} {j.removed} {j.changed}</td><td className="num">{j.affected}</td><td>{t.date(j.at)}</td></tr>)}</tbody></table></div></section>
      <section><h2 className="mb-3">{t('Accounts')}</h2><div className="panel scroll-x"><table className="data"><thead><tr><th>{t('Username')}</th><th className="num">{t('Reputation')}</th><th>{t('Role')}</th></tr></thead><tbody>{o.users.map((u) => <tr key={u.handle}><th scope="row">@{u.handle}{u.suspended && <span className="tag ms-2 text-bad">{t('Suspended')}</span>}</th><td className="num">{u.reputation}</td><td><UserRow handle={u.handle} role={u.role} suspended={u.suspended} /></td></tr>)}</tbody></table></div></section>
      {guides}
      <section><h2 className="mb-3">{t('Use in the last 30 days')}</h2>{o.events.length ? <div className="panel scroll-x max-w-2xl"><table className="data"><thead><tr><th>{t('Event')}</th><th>{t('Subject')}</th><th className="num">{t('Count')}</th></tr></thead><tbody>{o.events.map((e) => <tr key={e.event + e.subject}><td>{e.event}</td><td>{e.subject}</td><td className="num">{e.n}</td></tr>)}</tbody></table></div> : <p className="muted">{t('No activity recorded yet.')}</p>}</section>
      <section><h2 className="mb-3">{t('Activity log')}</h2>{o.audit.length ? <div className="panel scroll-x"><table className="data"><thead><tr><th>{t('Date')}</th><th>{t('Who')}</th><th>{t('Action')}</th><th>{t('Subject')}</th></tr></thead><tbody>{o.audit.map((x) => <tr key={x.id}><td>{t.date(x.at)}</td><td>{x.actor ? `@${x.actor}` : '—'}</td><td>{x.action}</td><td>{x.target}</td></tr>)}</tbody></table></div> : <p className="muted">{t('No activity recorded yet.')}</p>}</section>
    </div></>
}

export const dynamic = 'force-dynamic'

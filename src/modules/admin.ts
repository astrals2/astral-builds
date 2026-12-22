import { z } from 'zod'
import { UserError } from '@/core/errors'
import { evaluate, sanitizeConfig } from '@/core/engine'
import type { BuildConfig, GameStatus } from '@/core/types'
import type { Db, Query } from '@/db/client'
import { getAdapter } from '@/games/registry'
import type { Role, SessionUser } from './auth'
import { calcData } from './items'

const RANK: Record<Role, number> = { user: 0, contributor: 1, moderator: 2, admin: 3 }
export const can = (user: SessionUser | null, role: Role) => !!user && RANK[user.role] >= RANK[role]
/** Re-reads the role from the database: a stale session must not keep old powers. */
async function requireRole(db: Db, user: SessionUser, role: Role) {
  const [u] = await db.system<{ role: Role }>('select role from users where id = $1 and not suspended', [user.id])
  if (!u || RANK[u.role] < RANK[role]) throw new UserError('You do not have permission to do that.')
}
const log = (q: Query, user: SessionUser, action: string, target: string, detail: object = {}) => q('insert into audit_logs (actor_id, action, target, detail) values ($1, $2, $3, $4::text::jsonb)', [user.id, action, target, JSON.stringify(detail)])

export async function hideBuild(db: Db, user: SessionUser, id: string, reason: string) {
  await requireRole(db, user, 'moderator')
  await db.tx(async (q) => {
    const [b] = await q<{ author_id: string | null; title: string }>(`update builds set visibility = 'hidden', freshness_note = $2 where id = $1 returning author_id, title`, [id, reason.slice(0, 300)])
    if (!b) throw new UserError('That build was not found.')
    if (b.author_id) await q(`insert into notifications (user_id, kind, message) values ($1, 'moderation', $2)`, [b.author_id, `"${b.title}" was hidden by a moderator: ${reason.slice(0, 300)}`])
    await log(q, user, 'build.hide', id, { reason })
  })
}
/** Vouch for a build. It is recalculated first: a build that no longer works on live data cannot be called current. */
export async function verifyBuild(db: Db, user: SessionUser, id: string) {
  await requireRole(db, user, 'moderator')
  await db.tx(async (q) => {
    const [b] = await q<{ game: string; config: BuildConfig; version: number }>(`select b.game_slug as game, b.config, g.current_version_id::int as version from builds b join games g on g.slug = b.game_slug where b.id = $1 and b.visibility = 'published' for update of b for share of g`, [id])
    const adapter = b && getAdapter(b.game)
    if (!adapter) throw new UserError('Only published builds can be verified.')
    const config = sanitizeConfig(adapter, b.config), ids = Object.values(config.slots).filter((s): s is string => !!s), data = await calcData(q, b.game, ids)
    const gone = ids.filter((x) => !data.items.some((i) => i.id === x))
    if (gone.length) throw new UserError(`These items are no longer in the game data: ${gone.join(', ')}.`)
    const { issues, result } = evaluate(adapter, config, data.items, data.aux), error = issues.find((i) => i.level === 'error')
    if (error) throw new UserError(`This build is no longer valid: ${error.message}`)
    await q(`update builds set origin = case when origin = 'platform' then origin else 'verified' end, freshness = 'current', freshness_note = '', verified_at = now(), metrics = $2::text::jsonb, version_id = $3::int, adapter_version = $4 where id = $1`, [id, JSON.stringify(result.metrics), b.version, adapter.adapterVersion])
    await log(q, user, 'build.verify', id)
  })
}
export async function hideComment(db: Db, user: SessionUser, id: string) {
  await requireRole(db, user, 'moderator')
  await db.tx(async (q) => { await q('update comments set hidden = true where id = $1', [id]); await log(q, user, 'comment.hide', id) })
}
export interface ReportRow { id: string; target_type: string; target_id: string; reason: string; details: string; status: string; at: Date; reporter: string | null; href: string | null }
export async function listReports(db: Db, user: SessionUser, status = 'open') {
  await requireRole(db, user, 'moderator')
  return db.system<ReportRow>(
    `select r.id, r.target_type, r.target_id, r.reason, r.details, r.status, r.created_at as at, p.handle as reporter,
      case r.target_type when 'build' then (select '/games/' || b.game_slug || '/builds/' || b.slug from builds b where b.id::text = r.target_id) when 'item' then '/games/' || split_part(r.target_id, '/', 1) || '/items/' || split_part(r.target_id, '/', 2)
        when 'comment' then (select '/games/' || b.game_slug || '/builds/' || b.slug from comments c join builds b on b.id = c.build_id where c.id::text = r.target_id) end as href
     from reports r left join profiles p on p.user_id = r.reporter_id where r.status = $1 order by r.created_at desc limit 100`, [status])
}
export async function resolveReport(db: Db, user: SessionUser, id: string, status: 'resolved' | 'dismissed', resolution: string) {
  await requireRole(db, user, 'moderator')
  await db.tx(async (q) => {
    const [r] = await q<{ reporter_id: string | null }>(`update reports set status = $2, resolution = $3, resolver_id = $4, resolved_at = now() where id = $1 and status = 'open' returning reporter_id`, [id, status, resolution.slice(0, 500), user.id])
    if (!r) throw new UserError('That report is already closed.')
    if (r.reporter_id) await q(`insert into notifications (user_id, kind, message) values ($1, 'report', $2)`, [r.reporter_id, `Your report was ${status}.${resolution ? ` ${resolution.slice(0, 300)}` : ''}`])
    await log(q, user, `report.${status}`, id, { resolution })
  })
}
export async function setRole(db: Db, user: SessionUser, handle: string, role: Role) {
  await requireRole(db, user, 'admin')
  if (!(role in RANK)) throw new UserError('Unknown role.')
  await db.tx(async (q) => {
    const [t] = await q<{ id: string; role: Role }>('select u.id, u.role from users u join profiles p on p.user_id = u.id where p.handle = $1 for update of u', [handle])
    if (!t) throw new UserError('That user was not found.')
    if (t.role === 'admin' && role !== 'admin' && (await q(`select 1 from users where role = 'admin'`)).length === 1) throw new UserError('This is the last admin account.')
    await q('update users set role = $2::text::user_role where id = $1', [t.id, role]); await log(q, user, 'user.role', t.id, { from: t.role, to: role })
  })
}
export async function setSuspended(db: Db, user: SessionUser, handle: string, suspended: boolean) {
  await requireRole(db, user, 'admin')
  if (handle === user.handle) throw new UserError('You cannot suspend yourself.')
  await db.tx(async (q) => {
    const [t] = await q<{ id: string }>('update users set suspended = $2 where id = (select user_id from profiles where handle = $1) returning id', [handle, suspended])
    if (!t) throw new UserError('That user was not found.')
    if (suspended) await q('delete from sessions where user_id = $1', [t.id])
    await log(q, user, suspended ? 'user.suspend' : 'user.restore', t.id)
  })
}
export async function setGameStatus(db: Db, user: SessionUser, slug: string, status: GameStatus, note: string) {
  await requireRole(db, user, 'admin')
  await db.tx(async (q) => {
    const [g] = await q<{ version: number | null }>('select current_version_id::int as version from games where slug = $1', [slug])
    if (!g) throw new UserError('That game was not found.')
    if (status === 'available' && !g.version) throw new UserError('Import data for this game before making it available.')
    await q('update games set status = $2::text::game_status, status_note = $3, updated_at = now() where slug = $1', [slug, status, note.slice(0, 300)]); await log(q, user, 'game.status', slug, { status, note })
  })
}
const gameSchema = z.object({ slug: z.string().regex(/^[a-z0-9-]{2,60}$/, 'Use lowercase letters, numbers and dashes for the address.'), name: z.string().trim().min(2).max(80), section: z.string().trim().min(2).max(60) })
export async function addGame(db: Db, user: SessionUser, raw: z.input<typeof gameSchema>) {
  await requireRole(db, user, 'admin')
  const p = gameSchema.safeParse(raw)
  if (!p.success) throw new UserError(p.error.issues[0]!.message)
  await db.tx(async (q) => {
    const rows = await q(`insert into games (slug, name, section, position, status_note) select $1, $2, $3, coalesce(max(position), 0) + 1, 'Added by an administrator; no data yet.' from games on conflict do nothing returning slug`, [p.data.slug, p.data.name, p.data.section])
    if (!rows.length) throw new UserError('A game with that address already exists.')
    await log(q, user, 'game.add', p.data.slug)
  })
}
const guideSchema = z.object({ game: z.string(), slug: z.string().regex(/^[a-z0-9-]{3,80}$/, 'Use lowercase letters, numbers and dashes for the address.'), title: z.string().trim().min(3).max(120), summary: z.string().trim().min(3).max(300), stage: z.enum(['fundamentals', 'early', 'mid', 'endgame']), body: z.string().trim().min(20).max(40_000), published: z.boolean() })
export async function saveGuide(db: Db, user: SessionUser, raw: z.input<typeof guideSchema>) {
  await requireRole(db, user, 'contributor')
  const p = guideSchema.safeParse(raw)
  if (!p.success) throw new UserError(p.error.issues[0]!.message)
  const g = p.data
  // Contributors draft; publishing needs a moderator.
  const mayReplace = await requireRole(db, user, 'moderator').then(() => true, () => false)
  if (g.published && !mayReplace) throw new UserError('You do not have permission to do that.')
  await db.tx(async (q) => {
    if (!(await q('select 1 from games where slug = $1', [g.game])).length) throw new UserError('That game was not found.')
    const rows = await q(`insert into guides (game_slug, slug, title, summary, stage, body, published, version_id, author_id) select $1, $2, $3, $4, $5, $6, $7, current_version_id, $8 from games where slug = $1
      on conflict (game_slug, slug) do update set title = excluded.title, summary = excluded.summary, stage = excluded.stage, body = excluded.body, published = excluded.published, version_id = excluded.version_id, updated_at = now()
      where $9::boolean or (not guides.published and guides.author_id = $8) returning id`, [g.game, g.slug, g.title, g.summary, g.stage, g.body, g.published, user.id, mayReplace])
    if (!rows.length) throw new UserError('There is already a guide at that address. Ask a moderator to change it, or use another address.')
    await log(q, user, 'guide.save', `${g.game}/${g.slug}`, { published: g.published })
  })
}
export async function overview(db: Db, user: SessionUser) {
  await requireRole(db, user, 'moderator')
  const s = db.system
  const [counts, jobs, audit, review, users, events] = await Promise.all([
    s<{ users: number; builds: number; items: number; reports: number }>(`select (select count(*)::int from users) as users, (select count(*)::int from builds where visibility = 'published') as builds, (select coalesce(sum(live), 0)::int from game_items) as items, (select count(*)::int from reports where status = 'open') as reports`),
    s<{ id: number; game: string; status: string; message: string; added: number; removed: number; changed: number; affected: number; at: Date }>(`select id::int as id, game_slug as game, status, message, added, removed, changed, affected_builds as affected, started_at as at from ingestion_jobs order by id desc limit 20`),
    s<{ id: number; action: string; target: string; actor: string | null; at: Date }>(`select a.id::int as id, a.action, case when a.action like 'user.%' then coalesce('@' || (select t.handle from profiles t where t.user_id::text = a.target), 'deleted account') else a.target end as target, p.handle as actor, a.created_at as at from audit_logs a left join profiles p on p.user_id = a.actor_id order by a.id desc limit 30`),
    s<{ id: string; title: string; href: string; freshness: string; note: string }>(`select id, title, '/games/' || game_slug || '/builds/' || slug as href, freshness, freshness_note as note from builds where visibility = 'published' and freshness in ('awaiting_review', 'possibly_outdated', 'outdated') order by updated_at desc limit 50`),
    s<{ handle: string; role: Role; suspended: boolean; reputation: number }>(`select p.handle, u.role, u.suspended, p.reputation from users u join profiles p on p.user_id = u.id order by u.created_at desc limit 50`),
    s<{ event: string; subject: string; n: number }>(`select event, subject, sum(count)::int as n from daily_events where day > current_date - 30 group by 1, 2 order by n desc limit 40`),
  ])
  return { counts: counts[0]!, jobs, audit, review, users, events }
}
export const logImport = (db: Db, user: SessionUser, game: string, result: object) => log(db.system, user, 'data.import', game, result)

import { z } from 'zod'
import { UserError } from '@/core/errors'
import type { Db } from '@/db/client'
import type { SessionUser } from './auth'
import { rowId } from './public-builds'

const id = z.uuid()
export async function rateBuild(db: Db, user: SessionUser, buildId: string, score: number) {
  if (!id.safeParse(buildId).success || !Number.isInteger(score) || score < 1 || score > 5) throw new UserError('Choose a rating from 1 to 5.')
  buildId = (await rowId(db, buildId, true))!
  const [b] = await db.system<{ author: string | null }>('select author_id as author from builds where id = $1', [buildId])
  if (b?.author === user.id) throw new UserError('You cannot rate your own build.')
  await db.as(user.id, (q) => q('insert into ratings (build_id, user_id, score) values ($1, app_uid(), $2::int) on conflict (build_id, user_id) do update set score = excluded.score', [buildId, score]))
  // Reputation: each distinct rater of 4+ on a published build counts once per creator, so one fan cannot farm it.
  if (b?.author) await db.system(`update profiles set reputation = (select count(distinct r.user_id)::int from ratings r join builds x on x.id = r.build_id where x.author_id = $1 and r.score >= 4 and x.visibility = 'published') where user_id = $1`, [b.author])
}
export async function toggleFavorite(db: Db, user: SessionUser, id: string): Promise<boolean> {
  const buildId = await rowId(db, id, true)
  return db.as(user.id, async (q) => {
    if ((await q('delete from favorites where user_id = app_uid() and build_id = $1 returning 1', [buildId])).length) return false
    await q('insert into favorites (user_id, build_id) values (app_uid(), $1)', [buildId])
    return true
  })
}
export async function toggleFollow(db: Db, user: SessionUser, handle: string): Promise<boolean> {
  const [c] = await db.system<{ id: string }>('select user_id as id from profiles where handle = $1', [handle])
  if (!c) throw new UserError('That creator was not found.')
  if (c.id === user.id) throw new UserError('You cannot follow yourself.')
  return db.as(user.id, async (q) => {
    if ((await q('delete from follows where follower_id = app_uid() and creator_id = $1 returning 1', [c.id])).length) return false
    await q('insert into follows (follower_id, creator_id) values (app_uid(), $1)', [c.id])
    return true
  })
}
export async function addComment(db: Db, user: SessionUser, buildId: string, body: string): Promise<string> {
  const text = body.trim()
  if (!text || text.length > 2000) throw new UserError('Write between 1 and 2000 characters.')
  if ((text.match(/https?:\/\//g) ?? []).length > 2) throw new UserError('Use at most two links in a comment.')
  buildId = (await rowId(db, buildId, true))!
  const [c] = await db.as(user.id, async (q) => {
    if ((await q('select 1 from comments where user_id = app_uid() and build_id = $1 and body = $2', [buildId, text])).length) throw new UserError('You already posted that comment.')
    // The id is made here: RETURNING would need select rights the policy grants only after insert.
    return q<{ id: string }>('insert into comments (build_id, user_id, body) values ($1, app_uid(), $2) returning id', [buildId, text])
  })
  await db.system(`insert into notifications (user_id, actor_id, kind, message, href) select author_id, $3::text::uuid, 'comment', $2, '/games/' || game_slug || '/builds/' || slug from builds where id = $1 and author_id is not null and author_id <> $3::text::uuid`, [buildId, `${user.displayName} commented on your build.`, user.id])
  return c!.id
}
export const listComments = async (db: Db, userId: string | null, buildId: string) => {
  const row = await rowId(db, buildId)
  return db.as(userId, (q) => q<{ id: string; body: string; handle: string; name: string; at: Date; hidden: boolean }>(
    'select c.id, c.body, c.hidden, p.handle, p.display_name as name, c.created_at as at from comments c join profiles p on p.user_id = c.user_id where c.build_id = $1 order by c.created_at desc limit 100', [row]))
}
export const deleteComment = (db: Db, user: SessionUser, commentId: string) => db.as(user.id, (q) => q('delete from comments where id = $1 and user_id = app_uid()', [commentId]))

export const reportSchema = z.object({ type: z.enum(['build', 'item', 'comment', 'contact']), id: z.string().max(200), reason: z.enum(['incorrect', 'outdated', 'abuse', 'spam', 'other']), details: z.string().trim().min(5, 'Describe the problem in a few words.').max(2000) })
export async function reportTarget(db: Db, user: SessionUser | null, raw: z.input<typeof reportSchema>) {
  const p = reportSchema.safeParse(raw)
  if (!p.success) throw new UserError(p.error.issues[0]!.message)
  if (p.data.type === 'build' && id.safeParse(p.data.id).success) p.data.id = (await rowId(db, p.data.id, true))!
  await db.as(user?.id ?? null, (q) => q('insert into reports (reporter_id, target_type, target_id, reason, details) values (app_uid(), $1, $2, $3, $4)', [p.data.type, p.data.id, p.data.reason, p.data.details]))
}

export interface Profile { id: string; handle: string; name: string; bio: string; reputation: number; since: Date; followers: number; builds: number; following: boolean }
export async function getProfile(db: Db, viewer: string | null, handle: string): Promise<Profile | null> {
  const [p] = await db.as(viewer, (q) => q<Profile>(
    `select p.user_id as id, p.handle, p.display_name as name, p.bio, p.reputation, p.created_at as since, (select count(*)::int from follows where creator_id = p.user_id) as followers,
      (select count(*)::int from builds where author_id = p.user_id and visibility = 'published') as builds, exists (select 1 from follows where creator_id = p.user_id and follower_id = app_uid()) as following from profiles p where p.handle = $1`, [handle]))
  return p ?? null
}
export async function updateProfile(db: Db, user: SessionUser, displayName: string, bio: string) {
  const name = displayName.trim(), text = bio.trim()
  if (!name || name.length > 40) throw new UserError('Your name needs 1 to 40 characters.')
  if (text.length > 500) throw new UserError('Keep your bio under 500 characters.')
  await db.as(user.id, (q) => q('update profiles set display_name = $1, bio = $2 where user_id = app_uid()', [name, text]))
}

export interface Collection { id: string; name: string; isPublic: boolean; count: number; handle: string }
export const listCollections = (db: Db, viewer: string | null, ownerHandle: string) => db.as(viewer, (q) => q<Collection>(
  `select c.id, c.name, c.is_public as "isPublic", p.handle, (select count(*)::int from collection_builds x where x.collection_id = c.id) as count from collections c join profiles p on p.user_id = c.user_id where p.handle = $1 order by c.created_at desc`, [ownerHandle]))
export const getCollection = async (db: Db, viewer: string | null, cid: string) => !id.safeParse(cid).success ? null : (await db.as(viewer, (q) => q<Collection>(
  `select c.id, c.name, c.is_public as "isPublic", p.handle, 0 as count from collections c join profiles p on p.user_id = c.user_id where c.id = $1`, [cid])))[0] ?? null
export async function createCollection(db: Db, user: SessionUser, name: string, isPublic: boolean) {
  const n = name.trim()
  if (!n || n.length > 60) throw new UserError('Name the collection in 1 to 60 characters.')
  await db.as(user.id, async (q) => {
    if ((await q('select 1 from collections where user_id = app_uid()')).length >= 50) throw new UserError('You have reached 50 collections.')
    await q('insert into collections (user_id, name, is_public) values (app_uid(), $1, $2)', [n, isPublic])
  })
}
export const deleteCollection = (db: Db, user: SessionUser, cid: string) => db.as(user.id, (q) => q('delete from collections where id = $1', [cid]))
export async function toggleInCollection(db: Db, user: SessionUser, cid: string, id: string): Promise<boolean> {
  const buildId = await rowId(db, id, true)
  return db.as(user.id, async (q) => {
    if ((await q('delete from collection_builds where collection_id = $1 and build_id = $2 returning 1', [cid, buildId])).length) return false
    await q('insert into collection_builds (collection_id, build_id) values ($1, $2)', [cid, buildId])
    return true
  })
}
export const myBuildState = async (db: Db, user: SessionUser, buildId: string) => {
  // Null when nobody has done anything with a platform build yet: nothing matches it.
  const row = await rowId(db, buildId)
  return db.as(user.id, async (q) => ({
    favorite: (await q('select 1 from favorites where user_id = app_uid() and build_id = $1', [row])).length > 0,
    score: (await q<{ score: number }>('select score from ratings where user_id = app_uid() and build_id = $1', [row]))[0]?.score ?? null,
    collections: await q<{ id: string; name: string; has: boolean }>('select c.id, c.name, exists (select 1 from collection_builds x where x.collection_id = c.id and x.build_id = $1) as has from collections c where c.user_id = app_uid() order by c.name', [row]),
  }))
}
export const listNotifications = (db: Db, user: SessionUser) => db.as(user.id, (q) => q<{ id: number; kind: string; message: string; href: string | null; read: boolean; at: Date }>(
  'select id::int as id, kind, message, href, read_at is not null as read, created_at as at from notifications order by id desc limit 100'))
export const unreadCount = async (db: Db, user: SessionUser) => (await db.as(user.id, (q) => q<{ n: number }>('select count(*)::int as n from notifications where read_at is null')))[0]!.n
export const markAllRead = (db: Db, user: SessionUser) => db.as(user.id, (q) => q('update notifications set read_at = now() where read_at is null'))

'use server'
import { revalidatePath, updateTag } from 'next/cache'
import { UserError } from '@/core/errors'
import type { GameStatus } from '@/core/types'
import type { Db } from '@/db/client'
import { getAdapter } from '@/games/registry'
import { count } from '@/modules/analytics'
import * as admin from '@/modules/admin'
import * as auth from '@/modules/auth'
import * as builds from '@/modules/builds'
import * as community from '@/modules/community'
import { hitLimit, pseudonym } from '@/modules/rate-limit'
import { getDb } from './db'
import { gameTag, SHARED_PAGES } from './page'
import { clearSession, currentUser, sessionToken, startSession, visitorKey } from './session'

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; error: string }
async function run<T>(fn: (db: Db) => Promise<T>): Promise<Result<T>> {
  try { return { ok: true, data: await fn(await getDb()) } }
  catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message }
    console.error('action failed', e)
    return { ok: false, error: 'Something went wrong. Try again.' }
  }
}
/** Signed-in work, limited per account and minute. */
const asUser = <T>(name: string, perMinute: number, fn: (db: Db, user: auth.SessionUser) => Promise<T>) => run(async (db) => {
  const user = await currentUser()
  if (!user) throw new UserError('Sign in to do that.')
  if (!(await hitLimit(db, `${name}:${user.id}`, perMinute, 60))) throw new UserError('Too many attempts. Wait a minute and try again.')
  return fn(db, user)
})
const guard = async (db: Db, name: string, limit: number, seconds: number) => { if (!(await hitLimit(db, `${name}:${await visitorKey()}`, limit, seconds))) throw new UserError('Too many attempts. Wait a minute and try again.') }
/** Empties the cache of these games and of the pages that gather several games. Other games keep theirs. */
const refreshGames = (...slugs: string[]) => { for (const slug of new Set(slugs)) updateTag(gameTag(slug)); for (const page of SHARED_PAGES) revalidatePath(page, 'page') }
const gameOf = async (db: Db, id: unknown) => (await db.system<{ game: string }>('select game_slug as game from builds where id::text = $1', [str(id)])).map((b) => b.game)
const str = (v: unknown) => (typeof v === 'string' ? v : '')

export const signUp = async (input: { email: string; password: string; handle: string; displayName: string }) => run(async (db) => {
  await guard(db, 'signup', 5, 3600)
  const user = await auth.register(db, { email: str(input.email), password: str(input.password), handle: str(input.handle), displayName: str(input.displayName) || str(input.handle) })
  await startSession(user.id); await count(db, 'signup')
})
export const signIn = async (email: string, password: string) => run(async (db) => {
  await guard(db, 'login', 10, 300)
  if (!(await hitLimit(db, `login-account:${pseudonym(str(email).trim().toLowerCase().slice(0, 254))}`, 10, 900))) throw new UserError('Too many attempts. Wait a minute and try again.')
  const user = await auth.authenticate(db, str(email), str(password))
  if (!user) throw new UserError('Email or password is not correct.')
  await startSession(user.id)
})
export const signOut = async () => run(async (db) => { const t = await sessionToken(); if (t) await auth.endSession(db, t); await clearSession() })
export const updateProfile = async (name: string, bio: string) => asUser('profile', 10, async (db, u) => { await community.updateProfile(db, u, str(name), str(bio)); revalidatePath('/[locale]/creators/[handle]', 'page') })
export const changePassword = async (current: string, next: string) => asUser('password', 5, async (db, u) => { await auth.changePassword(db, u, str(current), str(next)); await startSession(u.id) })
export const deleteAccount = async (password: string) => asUser('delete-account', 5, async (db, u) => {
  const games = await db.system<{ game: string }>('select distinct game_slug as game from builds where author_id = $1::text::uuid', [u.id])
  await auth.deleteAccount(db, u, str(password)); await clearSession(); refreshGames(...games.map((g) => g.game))
})

export const saveBuild = async (input: builds.BuildInput) => asUser('save', 20, async (db, u) => { const r = await builds.saveBuild(db, u, input); refreshGames(...(await gameOf(db, r.id))); return r })
export const forkBuild = async (game: string, slug: string) => asUser('fork', 10, (db, u) => builds.forkBuild(db, u, str(game), str(slug)))
export const deleteBuild = async (id: string) => asUser('delete', 20, async (db, u) => { const games = await gameOf(db, id); await builds.deleteBuild(db, u, str(id)); refreshGames(...games) })
export const restoreRevision = async (id: string, revision: number) => asUser('save', 20, async (db, u) => { const r = await builds.restoreRevision(db, u, str(id), Number(revision)); refreshGames(...(await gameOf(db, id))); return r })
export const rateBuild = async (id: string, score: number) => asUser('rate', 30, async (db, u) => { await community.rateBuild(db, u, str(id), Number(score)); refreshGames(...(await gameOf(db, id))) })
export const toggleFavorite = async (id: string) => asUser('favorite', 60, (db, u) => community.toggleFavorite(db, u, str(id)))
export const toggleFollow = async (handle: string) => asUser('follow', 30, (db, u) => community.toggleFollow(db, u, str(handle)))
export const addComment = async (id: string, body: string) => asUser('comment', 5, async (db, u) => { await community.addComment(db, u, str(id), str(body)); return community.listComments(db, u.id, str(id)) })
export const deleteComment = async (id: string, buildId: string) => asUser('comment-delete', 20, async (db, u) => { await community.deleteComment(db, u, str(id)); return community.listComments(db, u.id, str(buildId)) })
export const createCollection = async (name: string, isPublic: boolean) => asUser('collection', 10, async (db, u) => { await community.createCollection(db, u, str(name), isPublic === true) })
export const deleteCollection = async (id: string) => asUser('collection', 10, async (db, u) => { await community.deleteCollection(db, u, str(id)) })
export const toggleInCollection = async (id: string, buildId: string) => asUser('collect', 60, (db, u) => community.toggleInCollection(db, u, str(id), str(buildId)))
export const markAllRead = async () => asUser('read', 30, async (db, u) => { await community.markAllRead(db, u) })
export const sendReport = async (input: { type: 'build' | 'item' | 'comment' | 'contact'; id: string; reason: 'incorrect' | 'outdated' | 'abuse' | 'spam' | 'other'; details: string }) => run(async (db) => { await guard(db, 'report', 5, 3600); await community.reportTarget(db, await currentUser(), input) })

export const hideBuild = async (id: string, reason: string) => asUser('mod', 60, async (db, u) => { await admin.hideBuild(db, u, str(id), str(reason)); refreshGames(...(await gameOf(db, id))) })
export const verifyBuild = async (id: string) => asUser('mod', 60, async (db, u) => { await admin.verifyBuild(db, u, str(id)); refreshGames(...(await gameOf(db, id))) })
export const hideComment = async (id: string) => asUser('mod', 60, (db, u) => admin.hideComment(db, u, str(id)))
export const resolveReport = async (id: string, status: 'resolved' | 'dismissed', note: string) => asUser('mod', 60, (db, u) => admin.resolveReport(db, u, str(id), status === 'resolved' ? 'resolved' : 'dismissed', str(note)))
export const setRole = async (handle: string, role: auth.Role) => asUser('admin', 30, (db, u) => admin.setRole(db, u, str(handle), role))
export const setSuspended = async (handle: string, suspended: boolean) => asUser('admin', 30, (db, u) => admin.setSuspended(db, u, str(handle), suspended === true))
export const setGameStatus = async (slug: string, status: GameStatus, note: string) => asUser('admin', 30, async (db, u) => { if (!['available', 'in_development', 'awaiting_data', 'legacy'].includes(status)) throw new UserError('Unknown status.'); await admin.setGameStatus(db, u, str(slug), status, str(note)); refreshGames(str(slug)) })
export const addGame = async (input: { slug: string; name: string; section: string }) => asUser('admin', 30, async (db, u) => { await admin.addGame(db, u, input); refreshGames(str(input.slug)) })
export const saveGuide = async (input: Parameters<typeof admin.saveGuide>[2]) => asUser('guide', 20, async (db, u) => { await admin.saveGuide(db, u, input); refreshGames(str(input.game)) })
/** Upload a dataset file. It passes the same validation as an automatic import. */
export const importDataset = async (json: string) => asUser('import', 3, async (db, u) => {
  if (!admin.can(u, 'admin')) throw new UserError('You do not have permission to do that.')
  let data: unknown
  try { data = JSON.parse(str(json)) } catch { throw new UserError('That file is not valid JSON.') }
  const { datasetSchema } = await import('@/core/dataset-schema'), { applyDataset } = await import('@/modules/ingestion')
  const parsed = datasetSchema.safeParse(data)
  if (!parsed.success) throw new UserError(`${parsed.error.issues[0]!.path.join('.')}: ${parsed.error.issues[0]!.message}`)
  if (!getAdapter(parsed.data.game)) throw new UserError('Builds are not supported for this game yet.')
  const r = await applyDataset(db, parsed.data as never)
  await admin.logImport(db, u, parsed.data.game, r); refreshGames(parsed.data.game)
  return r
})

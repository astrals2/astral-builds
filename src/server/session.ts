import 'server-only'
import { pseudonym } from '@/modules/rate-limit'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import { createSession, readSession, renewSession, SESSION_DAYS } from '@/modules/auth'
import { getDb } from './db'

const COOKIE = 'session'
export const sessionToken = async () => (await cookies()).get(COOKIE)?.value
export const currentUser = cache(async () => {
  const token = await sessionToken()
  // A page that only wants to know who is looking must still open without the database.
  // Not through `optional`: its pause and the DATABASE_OFF switch are for public reads, never for signing in.
  return token ? getDb().then((db) => readSession(db, token)).catch((e) => { console.error('session unavailable', e); return null }) : null
})
export async function startSession(userId: string) {
  const token = await createSession(await getDb(), userId)
  await keep(token)
}
const keep = async (token: string) => { (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_DAYS * 86400 }) }
/** Only route handlers and actions may write cookies, so renewal happens there and not while a page renders. */
export async function keepSignedIn() {
  const token = await sessionToken()
  if (token && (await renewSession(await getDb(), token))) await keep(token)
}
export const clearSession = async () => { (await cookies()).delete(COOKIE) }

/** A short-lived pseudonym for rate limits. The address itself is never stored. */
export async function visitorKey(h?: Headers) {
  const from = h ?? (await headers()), ip = from.get('x-real-ip') ?? from.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
  return pseudonym(`${new Date().toISOString().slice(0, 10)}|${ip}`)
}
/** Route handlers do not get the Origin check that server actions have. */
export const sameOrigin = (req: Request) => {
  const origin = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  try { return !!origin && new URL(origin).host === host } catch { return false }
}

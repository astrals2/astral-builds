import 'server-only'
import { createHash } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import { createSession, readSession, SESSION_DAYS } from '@/modules/auth'
import { getDb } from './db'

const COOKIE = 'session'
export const sessionToken = async () => (await cookies()).get(COOKIE)?.value
export const currentUser = cache(async () => {
  const token = await sessionToken()
  return token ? readSession(await getDb(), token) : null
})
export async function startSession(userId: string) {
  const token = await createSession(await getDb(), userId)
  ;(await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_DAYS * 86400 })
}
export const clearSession = async () => { (await cookies()).delete(COOKIE) }

/** A short-lived pseudonym for rate limits. The address itself is never stored. */
export async function visitorKey(h?: Headers) {
  const from = h ?? (await headers()), ip = from.get('x-real-ip') ?? from.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
  return createHash('sha256').update(`${new Date().toISOString().slice(0, 10)}|${process.env.RATE_LIMIT_SALT ?? ''}|${ip}`).digest('hex').slice(0, 24)
}
/** Route handlers do not get the Origin check that server actions have. */
export const sameOrigin = (req: Request) => {
  const origin = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  try { return !!origin && new URL(origin).host === host } catch { return false }
}

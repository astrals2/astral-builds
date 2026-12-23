import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto'
import { z } from 'zod'
import { UserError } from '@/core/errors'
import type { Db } from '@/db/client'

export type Role = 'user' | 'contributor' | 'moderator' | 'admin'
export interface SessionUser { id: string; handle: string; displayName: string; role: Role }
export const SESSION_DAYS = 365
const COST: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

const scrypt = (password: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scryptCb(password.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? no(e) : ok(k))))
const sha = (t: string) => createHash('sha256').update(t).digest('hex')
export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `scrypt$${COST.N}$${salt.toString('base64')}$${(await scrypt(password, salt)).toString('base64')}`
}
async function verify(password: string, stored: string) {
  const [, , salt, key] = stored.split('$')
  return timingSafeEqual(await scrypt(password, Buffer.from(salt!, 'base64')), Buffer.from(key!, 'base64'))
}
let decoy: Promise<string> | undefined

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.').max(254)),
  password: z.string().min(12, 'Use at least 12 characters.').max(200),
  handle: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/, 'Use 3 to 24 letters, numbers or underscores.'),
  displayName: z.string().trim().min(1).max(40),
})

export async function register(db: Db, input: z.input<typeof registerSchema>): Promise<SessionUser> {
  const parsed = registerSchema.safeParse(input)
  if (!parsed.success) throw new UserError(parsed.error.issues[0]!.message)
  const v = parsed.data, hash = await hashPassword(v.password)
  return db.tx(async (q) => {
    if ((await q('select 1 from users where email = $1 union all select 1 from profiles where handle = $2', [v.email, v.handle])).length) throw new UserError('That email or handle is already in use.')
    const [u] = await q<{ id: string }>('insert into users (email, password_hash) values ($1, $2) returning id', [v.email, hash])
    await q('insert into profiles (user_id, handle, display_name) values ($1, $2, $3)', [u!.id, v.handle, v.displayName])
    return { id: u!.id, handle: v.handle, displayName: v.displayName, role: 'user' as const }
  })
}

export async function authenticate(db: Db, email: string, password: string): Promise<SessionUser | null> {
  const [u] = await db.system<SessionUser & { hash: string; suspended: boolean }>(
    'select u.id, u.role, u.suspended, u.password_hash as hash, p.handle, p.display_name as "displayName" from users u join profiles p on p.user_id = u.id where u.email = $1', [email.trim().toLowerCase()])
  // Hash even when the account is missing, so response time does not reveal who has one.
  const ok = await verify(password.slice(0, 200), u?.hash ?? (await (decoy ??= hashPassword(randomBytes(12).toString('hex')))))
  return u && ok && !u.suspended ? { id: u.id, handle: u.handle, displayName: u.displayName, role: u.role } : null
}

/** Returns the raw token for the cookie. Only its hash is stored. */
export async function createSession(db: Db, userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  await db.system('delete from sessions where user_id = $1 and expires_at < now()', [userId])
  await db.system(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3::int))`, [sha(token), userId, SESSION_DAYS])
  return token
}
export async function readSession(db: Db, token: string | undefined): Promise<SessionUser | null> {
  if (!token || token.length > 100) return null
  const [u] = await db.system<SessionUser>(
    `select u.id, u.role, p.handle, p.display_name as "displayName" from sessions s join users u on u.id = s.user_id join profiles p on p.user_id = u.id
     where s.token_hash = $1 and s.expires_at > now() and not u.suspended`, [sha(token)])
  return u ?? null
}
/** Pushes the end of a session in use forward, at most once a day. True when it did, so the cookie can follow. */
export async function renewSession(db: Db, token: string): Promise<boolean> {
  const rows = await db.system(`update sessions set expires_at = now() + make_interval(days => $2::int) where token_hash = $1 and expires_at > now() and expires_at < now() + make_interval(days => $2::int - 1) returning 1`, [sha(token), SESSION_DAYS])
  return rows.length > 0
}
export const endSession = (db: Db, token: string) => db.system('delete from sessions where token_hash = $1', [sha(token)])

export async function changePassword(db: Db, user: SessionUser, current: string, next: string) {
  const [u] = await db.system<{ email: string }>('select email from users where id = $1', [user.id])
  if (!u || !(await authenticate(db, u.email, current))) throw new UserError('Your current password is not correct.')
  const parsed = registerSchema.shape.password.safeParse(next)
  if (!parsed.success) throw new UserError(parsed.error.issues[0]!.message)
  await db.system('update users set password_hash = $2 where id = $1', [user.id, await hashPassword(next)])
  await db.system('delete from sessions where user_id = $1', [user.id])
}
/** Removes the account and everything it owns (LGPD/GDPR erasure). */
export async function deleteAccount(db: Db, user: SessionUser, password: string) {
  const [u] = await db.system<{ email: string }>('select email from users where id = $1', [user.id])
  if (!u || !(await authenticate(db, u.email, password))) throw new UserError('Your password is not correct.')
  if (user.role === 'admin' && (await db.system(`select 1 from users where role = 'admin' and id <> $1`, [user.id])).length === 0) throw new UserError('You are the last admin. Give another account that role first.')
  await db.system('delete from users where id = $1', [user.id])
}

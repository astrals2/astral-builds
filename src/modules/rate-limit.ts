import { createHash } from 'node:crypto'
import type { Db } from '@/db/client'

/** An address or email becomes a pseudonym before it is used as a key. */
export const pseudonym = (v: string) => createHash('sha256').update(`${process.env.RATE_LIMIT_SALT ?? ''}|${v}`).digest('hex').slice(0, 24)

/** Fixed-window counter shared by every server instance. Returns false once over the limit. */
export async function hitLimit(db: Db, key: string, limit: number, seconds: number): Promise<boolean> {
  const bucket = Math.floor(Date.now() / 1000 / seconds)
  const [row] = await db.system<{ hits: number }>(
    'insert into rate_limits (key, bucket, expires_at) values ($1, $2, to_timestamp($3::float8)) on conflict (key, bucket) do update set hits = rate_limits.hits + 1 returning hits', [key, bucket, (bucket + 1) * seconds])
  if (row!.hits === 1) await db.system('delete from rate_limits where expires_at < now()')
  return row!.hits <= limit
}

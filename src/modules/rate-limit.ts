import type { Db } from '@/db/client'

/** Fixed-window counter shared by every server instance. Returns false once over the limit. */
export async function hitLimit(db: Db, key: string, limit: number, seconds: number): Promise<boolean> {
  const bucket = Math.floor(Date.now() / 1000 / seconds)
  const [row] = await db.system<{ hits: number }>(
    'insert into rate_limits (key, bucket) values ($1, $2) on conflict (key, bucket) do update set hits = rate_limits.hits + 1 returning hits', [key, bucket])
  if (row!.hits === 1) await db.system('delete from rate_limits where key = $1 and bucket < $2', [key, bucket])
  return row!.hits <= limit
}

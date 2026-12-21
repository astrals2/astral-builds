import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export type Row = Record<string, unknown>
/** One statement at a time, always parameterised. */
export type Query = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>
export interface Db {
  /** Full privileges. Only for system work: auth, seeding, moderation behind a role check. */
  system: Query
  tx<T>(fn: (q: Query) => Promise<T>): Promise<T>
  /** Runs as app_user with row level security. Pass null for a signed-out visitor. */
  as<T>(userId: string | null, fn: (q: Query) => Promise<T>): Promise<T>
  close(): Promise<void>
}

const impersonate = async (q: Query, userId: string | null) => {
  await q(`select set_config('app.user_id', $1, true)`, [userId ?? ''])
  await q('set local role app_user')
}

export async function openEmbedded(dir?: string): Promise<Db> {
  const [{ PGlite }, { pg_trgm }] = await Promise.all([import('@electric-sql/pglite'), import('@electric-sql/pglite/contrib/pg_trgm')])
  if (dir) mkdirSync(dirname(dir), { recursive: true })
  const pg = await PGlite.create({ dataDir: dir ?? 'memory://', extensions: { pg_trgm } })
  const wrap = (r: { query: (t: string, p?: unknown[]) => Promise<{ rows: unknown[] }> }): Query => async (t, p) => (await r.query(t, p)).rows as never
  const tx = <T>(fn: (q: Query) => Promise<T>) => pg.transaction((t) => fn(wrap(t))) as Promise<T>
  return { system: wrap(pg), tx, as: (u, fn) => tx(async (q) => { await impersonate(q, u); return fn(q) }), close: () => pg.close() }
}

export async function openPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import('postgres')
  // prepare: false keeps this compatible with Supabase's transaction pooler.
  const sql = postgres(url, { prepare: false, max: Number(process.env.DATABASE_POOL ?? 5), idle_timeout: 20, connect_timeout: 10 })
  // postgres.js sends strings as-is and serialises objects for json parameters, so callers pass JSON text with ::jsonb casts.
  const wrap = (s: { unsafe: typeof sql.unsafe }): Query => async (t, p) => [...(await s.unsafe(t, (p ?? []) as never[]))] as never
  const tx = <T>(fn: (q: Query) => Promise<T>) => sql.begin((t) => fn(wrap(t))) as Promise<T>
  return { system: wrap(sql), tx, as: (u, fn) => tx(async (q) => { await impersonate(q, u); return fn(q) }), close: () => sql.end() }
}

export const openDb = (): Promise<Db> => {
  const url = process.env.DATABASE_URL
  if (url) return openPostgres(url)
  if (process.env.VERCEL) throw new Error('DATABASE_URL is required on Vercel: the embedded database does not persist there.')
  return openEmbedded(process.env.EMBEDDED_DB_DIR ?? '.data/pg')
}

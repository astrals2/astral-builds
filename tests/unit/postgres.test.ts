/**
 * Runs the production driver over the real wire protocol. DATABASE_URL_TEST points it at a real,
 * empty Postgres (CI does this); without it, an embedded Postgres listens on a local socket.
 */
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { openPostgres, type Db } from '@/db/client'
import { migrate } from '@/db/migrate'
import { register } from '@/modules/auth'
import { applyDataset, syncCatalog } from '@/modules/ingestion'
import { smallDataset, WF } from '../db'

let db: Db, stop = async () => {}
beforeAll(async () => {
  let url = process.env.DATABASE_URL_TEST
  if (!url) {
    const pg = await PGlite.create({ extensions: { pg_trgm } }), server = new PGLiteSocketServer({ db: pg, port: 54329, host: '127.0.0.1' })
    await server.start(); stop = async () => { await server.stop(); await pg.close() }
    url = 'postgres://postgres:postgres@127.0.0.1:54329/postgres'; process.env.DATABASE_POOL = '1'
  }
  db = await openPostgres(url)
  await migrate(db); await syncCatalog(db); await applyDataset(db, smallDataset('warframe', WF))
}, 60_000)
afterAll(async () => { await db?.close(); await stop() })

it('stores json as objects, not as quoted text', async () => {
  const cols = await db.system<{ t: string; c: string }>(`select table_name t, column_name c from information_schema.columns where table_schema = 'public' and data_type = 'jsonb'`)
  expect(cols.length).toBeGreaterThan(3)
  for (const { t, c } of cols) expect((await db.system<{ n: number }>(`select count(*)::int n from "${t}" where jsonb_typeof("${c}") = 'string'`))[0]!.n, `${t}.${c}`).toBe(0)
})
it('applies row level security per request and leaves no identity behind', async () => {
  const u = await register(db, { email: 'pg@example.test', password: 'correct horse battery', handle: 'pg_user', displayName: 'Pg' })
  const who = () => db.as(null, (q) => q<{ r: string; u: string }>(`select current_user::text r, current_setting('app.user_id', true) u`))
  expect((await db.as(u.id, (q) => q<{ u: string }>(`select current_setting('app.user_id', true) u`)))[0]!.u).toBe(u.id)
  expect((await who())[0]).toEqual({ r: 'app_user', u: '' })
  await expect(db.as(null, (q) => q('select * from users'))).rejects.toThrow()
})
it('protects every table with row level security', async () => {
  expect(await db.system(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`)).toEqual([])
})
it('runs the import again without changes', async () => {
  expect(await applyDataset(db, smallDataset('warframe', WF))).toMatchObject({ status: 'unchanged' })
})

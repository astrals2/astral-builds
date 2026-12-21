/** The server holds the embedded database open, so the admin account is made before it starts. */
import { openDb } from '../../src/db/client'
import { register } from '../../src/modules/auth'
import { saveBuild } from '../../src/modules/builds'
const db = await openDb()
if (!(await db.system(`select 1 from profiles where handle = 'e2e_admin'`)).length) { const u = await register(db, { email: 'admin@example.test', password: 'correct horse battery', handle: 'e2e_admin', displayName: 'E2E admin' }); await db.system(`update users set role = 'admin' where id = $1`, [u.id])
  // Private drafts: enough for a second page of "Your builds".
  for (let i = 1; i <= 31; i++) await saveBuild(db, u, { game: 'warframe', title: `Draft number ${i}`, category: 'primary', visibility: 'draft', config: { slots: { weapon: 'soma-prime' }, inputs: {} } })
}
await db.close()

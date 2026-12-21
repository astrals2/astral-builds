/** The server holds the embedded database open, so the admin account is made before it starts. */
import { openDb } from '../../src/db/client'
import { register } from '../../src/modules/auth'
const db = await openDb()
if (!(await db.system(`select 1 from profiles where handle = 'e2e_admin'`)).length) { const u = await register(db, { email: 'admin@example.test', password: 'correct horse battery', handle: 'e2e_admin', displayName: 'E2E admin' }); await db.system(`update users set role = 'admin' where id = $1`, [u.id]) }
await db.close()

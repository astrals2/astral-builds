/** The server holds the embedded database open, so the admin account is made before it starts. */
import { openDb } from '../../src/db/client'
import { register } from '../../src/modules/auth'
import { saveBuild } from '../../src/modules/builds'
const db = await openDb()
let [admin] = await db.system<{ id: string }>(`select user_id as id from profiles where handle = 'e2e_admin'`)
if (!admin) { admin = await register(db, { email: 'admin@example.test', password: 'correct horse battery', handle: 'e2e_admin', displayName: 'E2E admin' }); await db.system(`update users set role = 'admin' where id = $1`, [admin.id]) }
// Private drafts: enough for a second page of "Your builds". A test deletes one, so every run tops them up.
const [{ n } = { n: 0 }] = await db.system<{ n: number }>('select count(*)::int as n from builds where author_id = $1', [admin.id])
console.log(`${n} drafts before topping up`)
for (let i = n; i < 31; i++) await saveBuild(db, admin as Parameters<typeof saveBuild>[1], { game: 'warframe', title: `Draft number ${i + 1}`, category: 'primary', visibility: 'draft', config: { slots: { weapon: 'soma-prime' }, inputs: {} } })
await db.close()

/** Makes the first admin: npm run user:role -- <handle> admin */
import { openDb } from '../src/db/client'
const [handle, role] = process.argv.slice(2)
if (!handle || !['user', 'contributor', 'moderator', 'admin'].includes(role ?? '')) { console.error('Usage: npm run user:role -- <handle> <user|contributor|moderator|admin>'); process.exit(1) }
const db = await openDb(), rows = await db.system('update users set role = $2::text::user_role where id = (select user_id from profiles where handle = $1) returning id::text as id', [handle.toLowerCase(), role])
if (rows.length) await db.system(`insert into audit_logs (action, target, detail) values ('user.role', $1, $2::text::jsonb)`, [rows[0]!.id, JSON.stringify({ to: role, via: 'command line' })])
console.log(rows.length ? `@${handle} is now ${role}.` : `No account called @${handle}.`)
await db.close(); process.exit(rows.length ? 0 : 1)

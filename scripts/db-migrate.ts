import { openDb } from '../src/db/client'
import { migrate } from '../src/db/migrate'
const db = await openDb()
console.log('Applied:', (await migrate(db)).join(', ') || 'nothing new')
await db.close()

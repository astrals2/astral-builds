import 'server-only'
import { openDb, type Db } from '@/db/client'

// One connection per process, kept across hot reloads in development.
const store = globalThis as unknown as { __db?: Promise<Db> }
export const getDb = (): Promise<Db> => (store.__db ??= openDb().catch((e) => { store.__db = undefined; throw e }))
/** Read public data as a signed-out visitor. */
export const pub = async <T>(fn: Parameters<Db['as']>[1] extends (q: infer Q) => unknown ? (q: Q) => Promise<T> : never): Promise<T> => (await getDb()).as(null, fn as never)

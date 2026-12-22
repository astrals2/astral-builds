type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
export type Item = { id: string; kind: string; name: string; data?: Record<string, unknown>; sourceUrl?: string }
export type Lookup = (item: Item) => string | undefined
export type Source = (items: Item[]) => Promise<Lookup>

export const json = async (url: string): Promise<Any> => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json() }
export const key = (name: string) => name.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')
/** Several kinds can share a name, so each kind reads only its own table. */
export const table = (rows: [string | undefined, string | undefined][]) => new Map(rows.filter((r): r is [string, string] => !!r[0] && !!r[1]).map(([name, url]) => [key(name), url]))
export const byName = (...tables: Map<string, string>[]): Lookup => (i) => tables.map((t) => t.get(key(i.name))).find(Boolean)
export const path = (...parts: string[]) => parts.map((p) => p.split('/').map(encodeURIComponent).join('/')).join('/')

import { inflateRawSync } from 'node:zlib'
import { getJson } from './http'
import type { GameItem } from '../../src/core/types'

export const slugify = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/α/g, 'alpha').replace(/β/g, 'beta').replace(/γ/g, 'gamma').replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item'

/** Give every item a readable id that stays unique inside its dataset. */
export function uniqueIds(items: GameItem[]): GameItem[] {
  const seen = new Map<string, number>()
  return items.map((item) => {
    const n = (seen.get(item.id) ?? 0) + 1
    seen.set(item.id, n)
    return n === 1 ? item : { ...item, id: `${item.id}-${n}` }
  })
}

/** Strip markup so source text can only ever be text. */
export const clean = (s: unknown, max = 600): string =>
  String(s ?? '').replace(/<[^>]*>/g, '').replace(/\\n|\r|\n/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)

export const round = (n: number, d = 4) => Number(n.toFixed(d))
export const today = () => new Date().toISOString().slice(0, 10)
export const nums = (o: Record<string, unknown>): Record<string, number> =>
  Object.fromEntries(Object.entries(o).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] !== 0))

/** Comma-separated values with quotes. Every row gets every column; missing cells are ''. */
export function parseCsv(text: string, separator = ','): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  const endRow = () => { row.push(cell); if (row.length > 1 || cell) rows.push(row); row = []; cell = '' }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false }
    else if (c === '"') quoted = true
    else if (c === separator) { row.push(cell); cell = '' }
    else if (c === '\n') endRow()
    else if (c !== '\r') cell += c
  }
  endRow()
  const [head = [], ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i] ?? ''])))
}

/** Text files inside a zip archive. Only the names asked for are read; nothing is written to disk. */
export const unzip = (zip: Buffer, names: string[], maxBytes?: number) => new Map([...unzipBytes(zip, names, maxBytes)].map(([k, b]) => [k, b.toString('utf8')]))
export function unzipBytes(zip: Buffer, names: string[], maxBytes = 200 * 1024 * 1024): Map<string, Buffer> {
  let end = zip.length - 22
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) throw new Error('Not a zip archive')
  const out = new Map<string, Buffer>()
  for (let at = zip.readUInt32LE(end + 16), left = zip.readUInt16LE(end + 10); left > 0; left--) {
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), nameLength = zip.readUInt16LE(at + 28), name = zip.toString('utf8', at + 46, at + 46 + nameLength)
    if (names.includes(name)) {
      const local = zip.readUInt32LE(at + 42), start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28), body = zip.subarray(start, start + size)
      out.set(name, method === 0 ? body : inflateRawSync(body, { maxOutputLength: maxBytes }))
    }
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32)
  }
  for (const n of names) if (!out.has(n)) throw new Error(`${n} is not in the archive`)
  return out
}

export const raw = (repo: string, ref: string, path: string) => `https://raw.githubusercontent.com/${repo}/${ref}/${path.split('/').map(encodeURIComponent).join('/')}`
/** Latest commit of a branch: a dataset's version when the source has none of its own. */
export const commit = async (repo: string, ref: string) => { const c = await getJson<{ sha: string; commit: { committer: { date: string } } }>(`https://api.github.com/repos/${repo}/commits/${ref}`); return { sha: c.sha, date: c.commit.committer.date.slice(0, 10), label: `${repo.split('/')[1]} of ${c.commit.committer.date.slice(0, 10)}` } }

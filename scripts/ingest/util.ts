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
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  const endRow = () => { row.push(cell); if (row.length > 1 || cell) rows.push(row); row = []; cell = '' }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false }
    else if (c === '"') quoted = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') endRow()
    else if (c !== '\r') cell += c
  }
  endRow()
  const [head = [], ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i] ?? ''])))
}

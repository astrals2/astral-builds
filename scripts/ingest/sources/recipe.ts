import { load } from 'js-yaml'
import type { GameDataset, GameItem } from '../../../src/core/types'
import type { Recipe } from '../../../src/games/recipe'
import { recipes } from '../../../src/games/recipes'
import { getText } from '../http'
import { clean, parseCsv, slugify, today } from '../util'
import { pageRow, tableRows } from '../html'
import { assertRobots } from '../robots'
import { assertNoTypedNumbers } from '../typed'
import { wikiRows } from '../wikitable'

type Table = Recipe['tables'][number]
type Row = Record<string, unknown>
const get = (o: unknown, path: string): unknown => o && typeof o === 'object' && Object.hasOwn(o, path) ? (o as Row)[path] : path.split('.').reduce<unknown>((v, k) => (v && typeof v === 'object' && Object.hasOwn(v, k) ? (v as Row)[k] : undefined), o)

/** "+1,200" and "15%" are numbers. "10/12" is two, so it is left out. */
const number = (v: unknown) => typeof v === 'string' && /^(?=.*\d)[+-]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?\s*%?$/.test(v.trim()) ? Number(v.replace(/[,%\s]/g, '')) : typeof v === 'string' ? Number.NaN : Number(v)

/** An object of name to level, such as the skills a character learns, reads as a list. A level below 1 means from the start. */
const listed = (v: unknown) => v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((n) => typeof n === 'number')
  ? Object.entries(v as Record<string, number>).map(([name, level]) => level >= 1 ? `${name} (level ${level})` : name).join('; ') : v

/** `Column~Label` reads the number after that label inside a cell; `A|B` are spellings. "+7/9/11" is an upgrade series and gives 7. */
function after(row: Row, field: string): unknown {
  const [column, labels] = field.split('~')
  if (labels === undefined) return get(row, field)
  const any = labels.split('|').map((l) => l.replace(/[.*+?^${}()[\]\\]/g, '\\$&')).join('|')
  // A label preceded by a word is another statistic: "Magical Defence" and "Mag. Defence" are not "Defence".
  return new RegExp(`(?<!(?:[A-Za-z]|\\b[A-Z][a-z]{0,3}\\.) ?)(?:${any})\\s*\\+?\\s*(-?\\d+)`).exec(String(get(row, column!) ?? ''))?.[1]
}

export function rows(text: string, t: Table, page = ''): Row[] {
  if (t.format === 'html') return tableRows(text, page, [...new Set([t.name, t.id, ...Object.values(t.stats).map((f) => f.split('~')[0]!)])].filter((f) => f !== 'section'))
  if (t.format === 'page') return [pageRow(text, page)]
  if (t.format === 'wikitable') return wikiRows(JSON.parse(text).parse.wikitext['*'])
  const parsed: unknown = t.format === 'csv' ? parseCsv(text) : t.format === 'yaml' ? load(text) : JSON.parse(text)
  const list = t.at ? get(parsed, t.at) : parsed
  if (!list || typeof list !== 'object') throw new Error(`Nothing at "${t.at ?? ''}" for ${t.kind}`)
  return Array.isArray(list) ? list as Row[] : Object.entries(list as Record<string, Row>).map(([key, v]) => ({ key, ...v }))
}

export function recipeItems(r: Recipe, tables: Row[][]): GameItem[] {
  const kept = r.tables.map((t, i) => tables[i]!.map((row) => ({ ...row, ...t.set })).filter((row) => Object.entries(t.where ?? {}).every(([f, allowed]) => allowed.map(String).includes(String(get(row, f)))) && !Object.entries(t.except ?? {}).some(([f, refused]) => refused.map(String).includes(String(get(row, f))))))
  const idOf = (t: Table, row: Row) => `${t.kind}-${slugify(String(get(row, t.id) ?? ''))}`
  const subjects = new Map<string, string>()
  r.tables.forEach((t, i) => { if (t.kind === r.subject) for (const row of kept[i]!) for (const key of [get(row, t.id), get(row, t.name)]) subjects.set(slugify(String(key)), idOf(t, row)) })
  const seen = new Set<string>()
  return r.tables.flatMap((t, i) => kept[i]!.flatMap((row): GameItem[] => {
    const id = idOf(t, row), name = clean(get(row, t.name), 80)
    if (!name || id === `${t.kind}-` || seen.has(id)) return []
    seen.add(id)
    const stats = Object.fromEntries(Object.entries(t.stats).flatMap(([stat, field]) => { const v = after(row, field), n = number(v); return v !== '' && v != null && Number.isFinite(n) ? [[stat, n]] : [] }))
    const who = t.classes ? get(row, t.classes) : undefined
    const names = (Array.isArray(who) ? who : String(who ?? '').split(/[,|;]/)).map((v) => String(v).trim()).filter(Boolean)
    const effects = (t.effects ?? []).map((field) => clean(listed(get(row, field)))).filter(Boolean)
    const acquisition = t.acquisition && clean(get(row, t.acquisition))
    return [{ id, kind: t.kind, name, stats, effects, tags: [], ...(acquisition && { acquisition }), sourceUrl: typeof row.page === 'string' ? row.page : r.source.url, data: { ...(!t.repeat && { unique: `${t.kind}-${slugify(name)}` }), ...(names.length && !names.some((n) => /^(all|everyone)$/i.test(n)) && { classes: names.flatMap((n) => subjects.get(slugify(n)) ?? []) }) } }]
  }))
}

/** A build is a choice, so every slot needs more items than it holds. */
export function enough(r: Recipe, items: GameItem[]) {
  for (const s of r.slots) {
    const need = (s.count ?? 1) + 2, own = items.filter((i) => i.kind === s.kind), numbered = own.filter((i) => Object.keys(i.stats).length).length
    if (own.length < need || (s.kind !== r.subject && numbered < need)) throw new Error(`${r.slug}: ${s.label} needs at least ${need} items with numbers, found ${numbered} of ${own.length}`)
  }
  return items
}

export const recipeSources = Object.fromEntries(recipes.map((r) => [r.slug, async (): Promise<GameDataset> => {
  assertNoTypedNumbers(r)
  const tables: Row[][] = []
  for (const t of r.tables) {
    const list: Row[] = [...t.rows ?? []]
    for (const url of [t.url].flat()) { await assertRobots(url); list.push(...rows(await getText(url), t, url)) }
    tables.push(list)
  }
  return { game: r.slug, version: `${r.source.name} of ${today()}`, generatedAt: new Date().toISOString(), aux: {}, items: enough(r, recipeItems(r, tables)), sources: [{ id: 'recipe', type: 'public_dataset', verifiedAt: today(), ...r.source }] }
}]))

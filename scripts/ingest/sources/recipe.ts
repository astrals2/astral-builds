import { load } from 'js-yaml'
import type { GameDataset, GameItem } from '../../../src/core/types'
import type { Recipe } from '../../../src/games/recipe'
import { recipes } from '../../../src/games/recipes'
import { getText } from '../http'
import { clean, parseCsv, slugify, today } from '../util'
import { wikiRows } from '../wikitable'

type Table = Recipe['tables'][number]
type Row = Record<string, unknown>
const get = (o: unknown, path: string): unknown => path.split('.').reduce<unknown>((v, k) => (v && typeof v === 'object' && Object.hasOwn(v, k) ? (v as Row)[k] : undefined), o)

export function rows(text: string, t: Table): Row[] {
  if (t.format === 'wikitable') return wikiRows(JSON.parse(text).parse.wikitext['*'])
  const parsed: unknown = t.format === 'csv' ? parseCsv(text) : t.format === 'yaml' ? load(text) : JSON.parse(text)
  const list = t.at ? get(parsed, t.at) : parsed
  if (!list || typeof list !== 'object') throw new Error(`Nothing at "${t.at ?? ''}" for ${t.kind}`)
  return Array.isArray(list) ? list as Row[] : Object.entries(list as Record<string, Row>).map(([key, v]) => ({ key, ...v }))
}

export function recipeItems(r: Recipe, tables: Row[][]): GameItem[] {
  const kept = r.tables.map((t, i) => tables[i]!.filter((row) => Object.entries(t.where ?? {}).every(([f, allowed]) => allowed.map(String).includes(String(get(row, f))))))
  const idOf = (t: Table, row: Row) => `${t.kind}-${slugify(String(get(row, t.id) ?? ''))}`
  const subjects = new Map<string, string>()
  r.tables.forEach((t, i) => { if (t.kind === r.subject) for (const row of kept[i]!) for (const key of [get(row, t.id), get(row, t.name)]) subjects.set(slugify(String(key)), idOf(t, row)) })
  const seen = new Set<string>()
  return r.tables.flatMap((t, i) => kept[i]!.flatMap((row): GameItem[] => {
    const id = idOf(t, row), name = clean(get(row, t.name), 80)
    if (!name || id === `${t.kind}-` || seen.has(id)) return []
    seen.add(id)
    const stats = Object.fromEntries(Object.entries(t.stats).flatMap(([stat, field]) => { const v = get(row, field), n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? [[stat, n]] : [] }))
    const who = t.classes ? get(row, t.classes) : undefined
    const names = (Array.isArray(who) ? who : String(who ?? '').split(/[,|;]/)).map((v) => String(v).trim()).filter(Boolean)
    const effects = (t.effects ?? []).map((field) => clean(get(row, field))).filter(Boolean)
    const acquisition = t.acquisition && clean(get(row, t.acquisition))
    return [{ id, kind: t.kind, name, stats, effects, tags: [], ...(acquisition && { acquisition }), sourceUrl: r.source.url, data: { ...(!t.repeat && { unique: `${t.kind}-${slugify(name)}` }), ...(names.length && { classes: names.flatMap((n) => subjects.get(slugify(n)) ?? []) }) } }]
  }))
}

export const recipeSources = Object.fromEntries(recipes.map((r) => [r.slug, async (): Promise<GameDataset> => {
  const tables: Row[][] = []
  for (const t of r.tables) tables.push(rows(await getText(t.url), t))
  return { game: r.slug, version: `${r.source.name} of ${today()}`, generatedAt: new Date().toISOString(), aux: {}, items: recipeItems(r, tables), sources: [{ id: 'recipe', type: 'public_dataset', verifiedAt: today(), ...r.source }] }
}]))

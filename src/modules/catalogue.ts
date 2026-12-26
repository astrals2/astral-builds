/**
 * The catalogue (games, items, platform builds, guides) is read from the files of the deployment,
 * never from the database: the database only holds what people create.
 * `scripts/catalogue.ts` writes the index at build time; without it, it is worked out in memory.
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { datasetSchema } from '@/core/dataset-schema'
import { evaluate, sanitizeConfig } from '@/core/engine'
import type { BuildConfig, GameDataset, GameItem, SourceRef } from '@/core/types'
import { getAdapter } from '@/games/registry'

/** A derived build and a guide, as `data/builds` and `data/guides.json` hold them. */
export interface SeedBuild { game: string; slug: string; title: string; category: string; difficulty: number | null; summary: string; guide: string; config: BuildConfig; method: object }
export interface SeedGuide { game: string; slug: string; title: string; summary: string; stage: string; body: string }
export interface Preview { id: string; name: string; kind: string }
/** What lists, filters and counts need of a platform build. The guide and the method stay in its file. */
export interface Card { slug: string; title: string; summary: string; category: string; difficulty: number | null; config: BuildConfig; metrics: Record<string, number | null>; objective: string | null; preview: Preview[] }
export interface GameIndex { version: string; versionId: number; at: string; checksum: string; live: number; sources: SourceRef[]; builds: Card[] }
export interface Index { games: Record<string, GameIndex>; guides: SeedGuide[] }
/** For each game, `[id, kind, name]` of its items, by name. */
export type Names = Record<string, [string, string, string][]>
export interface Source { index(): Index; names(): Names; dataset(slug: string): GameDataset | null; builds(slug: string): SeedBuild[] }

export const checksumOf = (d: Pick<GameDataset, 'items' | 'aux'>) => createHash('sha256').update(JSON.stringify([d.items, d.aux])).digest('hex')
export const tidy = (r: GameItem): GameItem => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)) as unknown as GameItem
const byName = new Intl.Collator('en').compare
const itemsOf = (d: GameDataset) => d.items.map((i) => tidy({ ...i, data: i.data ?? {} })).sort((a, b) => byName(a.name, b.name))

export function compile(datasets: Iterable<GameDataset>, builds: (slug: string) => SeedBuild[], guides: SeedGuide[]): { index: Index; names: Names } {
  const index: Index = { games: {}, guides }, names: Names = {}
  for (const input of datasets) {
    const d = datasetSchema.parse(input) as GameDataset, adapter = getAdapter(d.game)
    if (!adapter) continue
    const items = itemsOf(d), byId = new Map(items.map((i) => [i.id, i])), checksum = checksumOf(d)
    names[d.game] = items.map((i) => [i.id, i.kind, i.name])
    index.games[d.game] = {
      version: d.version, versionId: parseInt(checksum.slice(0, 7), 16) + 1, at: d.generatedAt, checksum, live: items.length, sources: d.sources,
      builds: builds(d.game).map((b): Card => {
        const config = sanitizeConfig(adapter, b.config), used = Object.values(config.slots).flatMap((id) => (id ? byId.get(id) ?? [] : []))
        const { issues, result } = evaluate(adapter, config, used, d.aux), error = issues.find((i) => i.level === 'error')
        if (error) throw new Error(`${b.game}/${b.slug}: ${error.message}`)
        const preview = adapter.slots.flatMap((s) => byId.get(config.slots[s.id] ?? '') ?? []).slice(0, 3).map(({ id, name, kind }) => ({ id, name, kind }))
        return { slug: b.slug, title: b.title, summary: b.summary, category: b.category, difficulty: b.difficulty, config, metrics: result.metrics, objective: (b.method as { objective?: string }).objective ?? null, preview }
      }),
    }
  }
  return { index, names }
}

const read = <T>(file: string) => JSON.parse(readFileSync(file, 'utf8')) as T
/** The files under `data/`. Slugs reach the disk only after they are found in the index or match the pattern. */
export function fileSource(root = process.cwd()): Source {
  const data = join(root, 'data'), safe = (slug: string) => /^[a-z0-9-]+$/.test(slug)
  const builds = (slug: string): SeedBuild[] => { const f = join(data, 'builds', `${slug}.json`); return safe(slug) && existsSync(f) ? read(f) : [] }
  const dataset = (slug: string): GameDataset | null => { const f = join(data, 'games', `${slug}.json`); return safe(slug) && existsSync(f) ? read(f) : null }
  const all = () => readdirSync(join(data, 'games')).filter((f) => f.endsWith('.json')).map((f) => read<GameDataset>(join(data, 'games', f)))
  let made: { index: Index; names: Names } | undefined
  const make = () => (made ??= compile(all(), builds, read(join(data, 'guides.json'))))
  const generated = <T>(name: string, else_: () => T) => { const f = join(data, 'generated', name); return existsSync(f) ? read<T>(f) : else_() }
  let index: Index | undefined, names: Names | undefined
  return {
    index: () => (index ??= generated('index.json', () => make().index)),
    names: () => (names ??= generated('names.json', () => make().names)),
    dataset, builds,
  }
}
/** A catalogue built from objects, for tests. */
export function memorySource(datasets: GameDataset[], builds: SeedBuild[] = [], guides: SeedGuide[] = []): Source {
  const of = (slug: string) => builds.filter((b) => b.game === slug), made = compile(datasets, of, guides), sets = new Map(datasets.map((d) => [d.game, d]))
  return { index: () => made.index, names: () => made.names, dataset: (slug) => sets.get(slug) ?? null, builds: of }
}

export interface GameData { live: GameItem[]; byId: Map<string, GameItem>; aux: Record<string, unknown> }
/** Opened games stay in memory. */
const KEEP = 12
let source = fileSource()
const opened = new Map<string, GameData>(), written = new Map<string, SeedBuild[]>()
export function setCatalogue(next: Source) { source = next; opened.clear(); written.clear() }
const remember = <T>(map: Map<string, T>, key: string, value: T) => { map.delete(key); map.set(key, value); if (map.size > KEEP) map.delete(map.keys().next().value!); return value }

export const catalogueIndex = () => source.index()
export const gameIndex = (slug: string): GameIndex | null => (Object.hasOwn(source.index().games, slug) ? source.index().games[slug]! : null)
export const itemNames = (slug: string) => source.names()[slug] ?? []
/** The items are shared between requests: read them, never change them. */
export function gameData(slug: string): GameData | null {
  const hit = opened.get(slug)
  if (hit) return remember(opened, slug, hit)
  const d = gameIndex(slug) && source.dataset(slug)
  if (!d) return null
  const live = itemsOf(d)
  return remember(opened, slug, { live, byId: new Map(live.map((i) => [i.id, i])), aux: d.aux })
}
/** The long text of one platform build. */
export function writtenBuild(game: string, slug: string): SeedBuild | null {
  const list = written.get(game) ?? source.builds(game)
  return remember(written, game, list).find((b) => b.slug === slug) ?? null
}

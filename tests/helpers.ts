import { readdirSync, readFileSync } from 'node:fs'
import { buildContext, defaultConfig } from '@/core/engine'
import type { BuildConfig, GameAdapter, GameDataset, InputValue } from '@/core/types'

const cache = new Map<string, GameDataset>()
export function dataset(slug: string): GameDataset {
  if (!cache.has(slug)) cache.set(slug, JSON.parse(readFileSync(`data/games/${slug}.json`, 'utf8')) as GameDataset)
  return cache.get(slug)!
}
export function ctx(adapter: GameAdapter, slots: Record<string, string>, inputs: Record<string, InputValue> = {}) {
  const base = defaultConfig(adapter)
  const data = dataset(adapter.slug)
  for (const id of Object.values(slots)) if (!data.items.some((i) => i.id === id)) throw new Error(`fixture item ${id} is not in ${adapter.slug}`)
  return buildContext({ slots: { ...base.slots, ...slots }, inputs: { ...base.inputs, ...inputs } }, data.items, data.aux)
}
export interface PublishedBuild { game: string; slug: string; title: string; config: BuildConfig; guide: string; metrics: Record<string, number | null>; method: { steps: string[] } }
export const publishedBuilds = () => readdirSync('data/builds').flatMap((f) => JSON.parse(readFileSync(`data/builds/${f}`, 'utf8')) as PublishedBuild[])

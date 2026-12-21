import { optimize, type OptimizeOptions } from '@/core/optimizer'
import type { BuildConfig, GameItem } from '@/core/types'
import { getAdapter } from '@/games/registry'

export interface Job { game: string; start: BuildConfig; items: GameItem[]; aux: Record<string, unknown>; options: OptimizeOptions }
self.onmessage = (e: MessageEvent<Job>) => {
  const { game, start, items, aux, options } = e.data
  try { self.postMessage({ ok: true, result: optimize(getAdapter(game)!, start, items, aux, options) }) }
  catch (error) { self.postMessage({ ok: false, error: error instanceof Error ? error.message : 'failed' }) }
}

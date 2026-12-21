import 'server-only'
import { alternatives, contributions, marginals } from '@/core/analysis'
import { evaluate, indexItems, sanitizeConfig } from '@/core/engine'
import type { BuildConfig } from '@/core/types'
import { getAdapter } from '@/games/registry'
import { getAux, itemsByKinds } from '@/modules/items'
import { pub } from './db'

/** Recalculates a build on the live data and explains each choice. */
export async function buildView(game: string, raw: BuildConfig, objective?: string) {
  const adapter = getAdapter(game)!, config = sanitizeConfig(adapter, raw), kinds = [...new Set(adapter.slots.filter((s) => config.slots[s.id]).flatMap((s) => s.kinds))]
  const [items, aux] = await pub((q) => Promise.all([itemsByKinds(q, game, kinds), getAux(q, game)])), index = indexItems(items), { issues, result } = evaluate(adapter, config, items, aux)
  const goals = adapter.metrics.filter((m) => m.objective), metric = goals.find((m) => m.id === objective) ?? goals.find((m) => result.metrics[m.id]) ?? goals[0]!
  return { adapter, config, index, issues, result, metric, worth: contributions(adapter, config, index, aux, metric.id), next: marginals(adapter, config, index, aux, metric.id), swaps: alternatives(adapter, config, items, index, aux, metric.id) }
}

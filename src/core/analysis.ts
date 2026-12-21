import { contextFrom, evaluateContext, type ItemIndex } from './engine'
import type { BuildConfig, GameAdapter } from './types'

export interface Contribution { slot: string; itemId: string; name: string; /** Change in the metric if this item is removed, as a fraction. */ loss: number }
/** What each item is worth: remove one at a time and measure. Losses overlap, so they do not add up to 100%. */
export function contributions(adapter: GameAdapter, config: BuildConfig, index: ItemIndex, aux: Record<string, unknown>, metric: string): Contribution[] {
  const full = evaluateContext(adapter, contextFrom(config, index, aux)).result.metrics[metric]
  if (!full) return []
  return adapter.slots.flatMap((s) => {
    const id = config.slots[s.id], item = id ? index.get(id) : undefined
    if (!item || s.required) return []
    const without = evaluateContext(adapter, contextFrom({ ...config, slots: { ...config.slots, [s.id]: null } }, index, aux)).result.metrics[metric]
    return without == null ? [] : [{ slot: s.id, itemId: item.id, name: item.name, loss: (full - without) / Math.abs(full) }]
  }).sort((a, b) => b.loss - a.loss)
}
export interface Marginal { input: string; label: string; step: number; gain: number }
/** Gain from adding a little of each attribute to the current build. */
export function marginals(adapter: GameAdapter, config: BuildConfig, index: ItemIndex, aux: Record<string, unknown>, metric: string): Marginal[] {
  const at = (c: BuildConfig) => evaluateContext(adapter, contextFrom(c, index, aux)).result.metrics[metric] ?? null
  const now = at(config)
  if (!now) return []
  return adapter.inputs.filter((i) => i.group === 'attributes' && i.type === 'number').flatMap((i) => {
    const step = (i.max ?? 100) > 150 && i.unit !== '%' ? 50 : 5, v = Number(config.inputs[i.id])
    if (v + step > (i.max ?? Infinity)) return []
    const next = at({ ...config, inputs: { ...config.inputs, [i.id]: v + step } })
    const gain = next == null ? 0 : (next - now) / Math.abs(now)
    return Math.abs(gain) < 1e-6 ? [] : [{ input: i.id, label: i.label, step, gain }]
  }).sort((a, b) => b.gain - a.gain)
}

import { contextFrom, evaluateContext, type ItemIndex } from './engine'
import type { BuildConfig, GameAdapter, GameItem } from './types'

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

export interface Alternative { itemId: string; name: string; /** Relative change in the metric after the swap. */ change: number }
/** For each filled slot, the closest valid replacements. The main item only gets ones of its own type. */
export function alternatives(adapter: GameAdapter, config: BuildConfig, items: GameItem[], index: ItemIndex, aux: Record<string, unknown>, metric: string, count = 3): Record<string, Alternative[]> {
  const base = contextFrom(config, index, aux), now = evaluateContext(adapter, base).result.metrics[metric]
  if (!now) return {}
  const sign = adapter.metrics.find((m) => m.id === metric)?.higherIsBetter === false ? -1 : 1, used = new Set(Object.values(config.slots)), memo = new Map<string, Alternative[]>()
  return Object.fromEntries(adapter.slots.flatMap((slot) => {
    const current = config.slots[slot.id]
    if (!current || !index.has(current)) return []
    // Identical jewels in interchangeable slots share one answer.
    const key = `${slot.group}|${slot.kinds}|${current}`
    let list = memo.get(key)
    if (!list) {
      list = items.filter((i) => slot.kinds.includes(i.kind) && !used.has(i.id) && (!slot.required || i.type === index.get(current)!.type) && (adapter.accepts?.(base, slot, i) ?? true)).flatMap((i) => {
        const { issues, result } = evaluateContext(adapter, contextFrom({ ...config, slots: { ...config.slots, [slot.id]: i.id } }, index, aux)), v = result.metrics[metric]
        return v == null || issues.some((x) => x.level === 'error') ? [] : [{ itemId: i.id, name: i.name, change: (v - now) / Math.abs(now) }]
      }).sort((a, b) => sign * (b.change - a.change) || a.name.localeCompare(b.name)).slice(0, count)
      memo.set(key, list)
    }
    return [[slot.id, list] as const]
  }))
}

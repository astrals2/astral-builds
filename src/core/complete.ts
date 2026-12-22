import { contextFrom, evaluateContext, indexItems } from './engine'
import { optimize, type OptimizeOptions } from './optimizer'
import type { BuildConfig, GameAdapter, GameItem, InputValue } from './types'

export interface FillStage {
  objective: string
  /** Slots this stage may fill, if they are still empty when it starts. */
  slots: string[]
  /** Shown to the reader next to every slot this stage fills. */
  why: string
  /** Conditions to assume while choosing. The build keeps its own. */
  inputs?: Record<string, InputValue>
  limits?: OptimizeOptions['limits']
}
export interface FillOptions {
  /** The metric the build was made for. Filling may never lower it. */
  keep: string
  slots: string[]
  stages: FillStage[]
  /** Reason for slots where no number separates the options. The first legal item by name is taken. */
  last: string
  maxEvaluations?: number
  /** Limits the build already meets. Filling may never break them. */
  limits?: OptimizeOptions['limits']
}
export interface FillResult { config: BuildConfig; reasons: Record<string, string> }

/**
 * Fill the slots the main search left empty, one reason at a time. A stage only keeps an item
 * whose removal would cost something, so a reason is never attached to an item it does not explain.
 */
export function completeBuild(adapter: GameAdapter, start: BuildConfig, items: GameItem[], aux: Record<string, unknown>, options: FillOptions): FillResult {
  const index = indexItems(items), reasons: Record<string, string> = {}
  const kept = adapter.metrics.find((m) => m.id === options.keep)!, order = kept.higherIsBetter ? 1 : -1
  const put = (c: BuildConfig, slot: string, id: string | null): BuildConfig => ({ ...c, slots: { ...c.slots, [slot]: id } })
  const look = (c: BuildConfig, metric: string, sign: number, more: OptimizeOptions['limits'] = []) => {
    const { issues, result } = evaluateContext(adapter, contextFrom(c, index, aux)), v = result.metrics[metric]
    const within = [...(options.limits ?? []), ...more].every((l) => (result.metrics[l.metric] ?? 0) >= (l.min ?? -Infinity) - 1e-9 && (result.metrics[l.metric] ?? 0) <= (l.max ?? Infinity) + 1e-9)
    return { legal: within && !issues.some((i) => i.level === 'error'), value: v == null ? -Infinity : sign * v }
  }
  const harmless = (c: BuildConfig, floor: number) => { const r = look(c, kept.id, order); return r.legal && r.value >= floor - 1e-9 }
  const candidates = (c: BuildConfig, slotId: string) => {
    const slot = adapter.slots.find((s) => s.id === slotId)!, ctx = contextFrom(c, index, aux)
    return items.filter((i) => slot.kinds.includes(i.kind) && (adapter.accepts?.(ctx, slot, i) ?? true))
  }
  const isEmpty = (c: BuildConfig, slots: string[]) => adapter.slots.map((s) => s.id).filter((id) => slots.includes(id) && !c.slots[id])
  let config = start

  for (const stage of options.stages) {
    const free = isEmpty(config, stage.slots)
    if (!free.length) continue
    const floor = look(config, kept.id, order).value, pool = new Set<string>()
    for (const slot of free) for (const i of candidates(config, slot)) if (!pool.has(i.id) && harmless(put(config, slot, i.id), floor)) pool.add(i.id)
    const assumed = { ...config, inputs: { ...config.inputs, ...stage.inputs } }, sign = adapter.metrics.find((m) => m.id === stage.objective)?.higherIsBetter === false ? -1 : 1
    const limits = [...(stage.limits ?? []), ...(options.limits ?? []), ...(stage.inputs ? [] : [{ metric: kept.id, [order > 0 ? 'min' : 'max']: order * floor }])]
    const found = optimize(adapter, assumed, items, aux, { objective: stage.objective, slots: free, pool: [...pool], limits, maxEvaluations: options.maxEvaluations })
    if (!found.feasible) continue
    let next = found.config
    // Take back whatever this reason does not explain, so a later one can. What keeps the rest within the limits of the stage is explained.
    for (const slot of [...free].reverse()) if (next.slots[slot]) {
      const without = put(next, slot, null), a = look(next, stage.objective, sign), b = look(without, stage.objective, sign, stage.limits)
      if (b.legal && b.value >= a.value - 1e-9) next = without
    }
    next = { ...next, inputs: config.inputs }
    if (!harmless(next, floor)) continue
    for (const slot of free) if (next.slots[slot]) reasons[slot] = stage.why
    config = next
  }
  const floor = look(config, kept.id, order).value
  for (const slot of isEmpty(config, options.slots)) {
    const pick = candidates(config, slot).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).find((i) => harmless(put(config, slot, i.id), floor))
    if (pick) { config = put(config, slot, pick.id); reasons[slot] = options.last }
  }
  return { config, reasons }
}

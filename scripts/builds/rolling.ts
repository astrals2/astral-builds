import type { BuildConfig } from '../../src/core/types'
import { contextFrom, indexItems } from '../../src/core/engine'
import { optimize } from '../../src/core/optimizer'
import type { Work } from './derive'

/** Main stats and substats depend on each other, so choosing items and placing rolls take turns. Each start is tried; the best end wins. */
export function rolling(starts: Record<string, number>[], pin?: { slot: string; options: (string | null)[] }) {
  return (w: Work, start: BuildConfig) => {
    let best: { config: BuildConfig; score: number } | undefined, evaluations = 0
    const all = w.spec.slots!, index = indexItems(w.items)
    for (const pinned of pin?.options ?? [null]) for (const seed of starts) {
      let config: BuildConfig = { slots: pin ? { ...start.slots, [pin.slot]: pinned } : { ...start.slots }, inputs: { ...start.inputs, ...seed } }, score = -Infinity
      const slots = pinned ? all.filter((s) => s !== pin!.slot) : all
      for (let round = 0; round < 6; round++) {
        const picked = optimize(w.adapter, config, w.items, w.aux, { objective: w.spec.objective, slots, maxEvaluations: 40_000 })
        // New main stats may lower a limit. Move what no longer fits before placing the rolls again.
        const inputs = { ...picked.config.inputs }, plan = w.adapter.allocation!(contextFrom(picked.config, index, w.aux))!
        let extra = 0
        for (const i of plan.inputs) { const over = Math.max(0, Number(inputs[i.id]) - i.max); inputs[i.id] = Number(inputs[i.id]) - over; extra += over }
        for (const i of plan.inputs) { const add = Math.min(extra, i.max - Number(inputs[i.id])); inputs[i.id] = Number(inputs[i.id]) + add; extra -= add }
        const placed = optimize(w.adapter, { ...picked.config, inputs }, w.items, w.aux, { objective: w.spec.objective, slots: [], allocate: true })
        evaluations += picked.evaluations + placed.evaluations
        if (!placed.feasible || placed.score == null || placed.score <= score + 1e-9) break
        score = placed.score; config = placed.config
        if (!best || score > best.score + 1e-9) best = { config, score }
      }
    }
    return { config: best?.config ?? start, evaluations, exhaustive: false }
  }
}

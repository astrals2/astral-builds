import { contextFrom, defaultConfig, evaluateContext, indexItems } from '@/core/engine'
import type { GameItem, InputValue } from '@/core/types'
import { getAdapter } from './registry'

export interface TierRow { id: string; name: string; group: string; value: number }
export interface TierSpec { id: string; title: string; metric: string; criteria: string; rows(items: GameItem[], aux: Record<string, unknown>): TierRow[] }

function spec(game: string, s: { id: string; title: string; metric: string; criteria: string; slot: string; inputs?: Record<string, InputValue>; filter: (i: GameItem) => boolean }): TierSpec {
  return { id: s.id, title: s.title, metric: s.metric, criteria: s.criteria, rows(items, aux) {
    const adapter = getAdapter(game)!, base = defaultConfig(adapter), list = items.filter(s.filter), index = indexItems(list)
    return list.flatMap((i) => {
      const config = { slots: { ...base.slots, [s.slot]: i.id }, inputs: { ...base.inputs, ...s.inputs } }
      const value = evaluateContext(adapter, contextFrom(config, index, aux)).result.metrics[s.metric]
      return value ? [{ id: i.id, name: i.name, group: i.type ?? i.kind, value }] : []
    })
  } }
}
const wf = (kind: string, title: string) => spec('warframe', { id: kind, title, slot: 'weapon', metric: 'sustained_dps', filter: (i) => i.kind === kind,
  criteria: 'Sustained damage per second with no mods, including reload time. Mods change this order a lot, especially for critical and status weapons. Charge time is not counted, so charged weapons rank too high.' })
const mh = (game: string, rarity: number) => spec(game, { id: 'weapons', title: 'Weapons', slot: 'weapon', metric: 'efr', filter: (i) => i.kind === 'weapon' && Number(i.rarity) >= rarity,
  criteria: `Effective raw with no skills or decorations, for weapons of rarity ${rarity} and above. Element, slots and set bonuses are not counted.` })

/** Rankings the engine can compute honestly. A game is left out when its maths cannot support one. */
export const tierSpecs: Record<string, TierSpec[]> = {
  warframe: [wf('primary', 'Primary weapons'), wf('secondary', 'Secondary weapons'), wf('melee', 'Melee weapons')],
  'monster-hunter-world': [mh('monster-hunter-world', 12)],
  'monster-hunter-wilds': [mh('monster-hunter-wilds', 7)],
  'elden-ring': [spec('elden-ring', { id: 'weapons', title: 'Weapons', slot: 'weapon', metric: 'ar_total', filter: (i) => i.kind === 'weapon', inputs: { str: 60, dex: 60, int: 60, fai: 60, arc: 60, upgrade: 25 },
    criteria: 'Attack rating at the highest upgrade with every damage attribute at 60 and the standard affinity. Attack speed, reach, weapon skills and status build-up are not counted.' })],
}

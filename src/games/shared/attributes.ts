import type { Allocation, CalcContext, InputDef, Issue } from '@/core/types'
import type { Totals } from './stat-game'

/**
 * Attribute points of a Souls-like game. The starting class is an item whose `data.base` holds the lowest value of each attribute.
 * `requirement` gives what the equipped weapon asks for.
 */
export function attributes(list: { id: string; label: string }[], o: { classSlot: string; max?: number; requirement?: (ctx: CalcContext) => Totals; /** Slot blamed when a requirement is not met. */ weaponSlot?: string }) {
  const max = o.max ?? 99, floor = (ctx: CalcContext): Totals => (ctx.equipped[o.classSlot]?.data?.base as Totals | undefined) ?? {}
  const inputs: InputDef[] = list.map((a) => ({ id: a.id, label: a.label, group: 'attributes', type: 'number', default: 10, min: 1, max }))
  const at = (ctx: CalcContext, id: string) => Number(ctx.config.inputs[id])
  return {
    inputs,
    sum: (ctx: CalcContext) => list.reduce((n, a) => n + at(ctx, a.id), 0),
    allocation(ctx: CalcContext): Allocation {
      const low = floor(ctx), need = o.requirement?.(ctx) ?? {}
      return { inputs: list.map((a) => ({ id: a.id, min: Math.min(at(ctx, a.id), Math.max(1, low[a.id] ?? 0, need[a.id] ?? 0)), max })), total: list.reduce((n, a) => n + at(ctx, a.id), 0) }
    },
    rules(ctx: CalcContext): Issue[] {
      const low = floor(ctx), need = o.requirement?.(ctx) ?? {}, cls = ctx.equipped[o.classSlot]?.name
      return list.flatMap((a): Issue[] => [
        ...(at(ctx, a.id) < (low[a.id] ?? 0) ? [{ level: 'warning' as const, message: `${cls} starts with ${low[a.id]} ${a.label}, so a lower value is not reachable.` }] : []),
        ...(at(ctx, a.id) < (need[a.id] ?? 0) ? [{ level: 'error' as const, slot: o.weaponSlot, message: `${ctx.equipped[o.weaponSlot!]?.name} needs ${need[a.id]} ${a.label}.` }] : []),
      ])
    },
  }
}

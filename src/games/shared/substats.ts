import type { Allocation, CalcContext, InputDef, Issue } from '@/core/types'
import type { Totals } from './stat-game'

export interface Substat { id: string; label: string; /** Value of one average roll. */ roll: number }
/**
 * Random substats, as a plan: so many average rolls in each stat. Every piece holds a stat once, as main stat or as substat,
 * so each piece with a stat as its main stat lowers how often that stat can roll.
 */
export function substats(list: Substat[], o: { max: number; perPiece: number; pieces: string[]; fixed: number }) {
  const used = (ctx: CalcContext, id: string) => o.perPiece * o.pieces.filter((p) => ctx.equipped[p]?.stats[id]).length
  const inputs: InputDef[] = [
    { id: 'rolls_fixed', label: 'Average rolls in every substat', group: 'attributes', type: 'number', default: 0, min: 0, max: o.fixed, help: 'Rolls you get without choosing them.' },
    ...list.map((s): InputDef => ({ id: `rolls_${s.id}`, label: `Extra rolls: ${s.label}`, group: 'attributes', type: 'number', default: 0, min: 0, max: o.max })),
  ]
  return {
    inputs,
    add(ctx: CalcContext): Totals { return Object.fromEntries(list.map((s) => [s.id, (Number(ctx.config.inputs.rolls_fixed) + Number(ctx.config.inputs[`rolls_${s.id}`])) * s.roll])) },
    allocation(ctx: CalcContext): Allocation {
      const all = list.map((s) => ({ id: `rolls_${s.id}`, min: 0, max: o.max - used(ctx, s.id) }))
      return { inputs: all, total: all.reduce((n, i) => n + Number(ctx.config.inputs[i.id] ?? 0), 0) }
    },
    rules: (ctx: CalcContext): Issue[] => list.flatMap((s) => (Number(ctx.config.inputs[`rolls_${s.id}`]) > o.max - used(ctx, s.id) ? [{ level: 'warning' as const, message: `${s.label} has more rolls than these main stats leave room for.` }] : [])),
  }
}

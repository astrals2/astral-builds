import type { CalcContext, GameItem, SlotDef } from '@/core/types'
import { statGame, type StatGame } from './stat-game'

/**
 * Games whose items describe their power in words. The importer notes which skills each text names and the damage bonus it states.
 * `data.powers` holds them for an item, `aux.sets[id].powers` for each bonus of a set. An item with `data.fewer` lowers what sets need by one.
 */
interface Power { s: string[]; m: number; b?: 1 }
interface ThemeSet { name: string; powers: Record<string, Power[]> }
export interface ThemeGame extends Pick<StatGame, 'slug' | 'adapterVersion' | 'kinds' | 'categories' | 'limitations' | 'sourceUrl' | 'fits' | 'refusal' | 'rules'> {
  /** Slots besides class and skill. */
  slots: SlotDef[]
  /** Slots whose item gives only its power, not a piece of its set. */
  powerOnly?: string[]
  /** False when the texts carry no numbers: only mentions are counted. */
  numbers: boolean
}
export function themeGame(g: ThemeGame) {
  const metric = (id: string, label: string, digits: number, provenance: 'estimated' | 'calculated') => ({ id, label, format: 'number' as const, group: 'offence' as const, higherIsBetter: true, provenance, digits, objective: true, formula: id === 'multiplier' ? 'multiplier' : 'mentions' })
  const active = (ctx: CalcContext) => {
    const pieces = new Map<string, number>(), worn = Object.entries(ctx.equipped), fewer = worn.some(([, i]) => i?.data?.fewer) ? 1 : 0
    for (const [slot, i] of worn) if (typeof i?.data?.set === 'string' && !g.powerOnly?.includes(slot)) pieces.set(i.data.set, (pieces.get(i.data.set) ?? 0) + 1)
    return [...pieces].flatMap(([id, n]) => { const s = (ctx.aux.sets as Record<string, ThemeSet> | undefined)?.[id]; return s && n >= 2 ? Object.entries(s.powers).filter(([need]) => Math.max(2, Number(need) - fewer) <= n).map(([, p]) => p) : [] })
  }
  return statGame({
    ...g, stats: [], classSlot: 'class',
    slots: [{ id: 'class', label: 'Class', kinds: ['class'], group: 'Character', required: true }, { id: 'skill', label: 'Main skill', kinds: ['skill'], group: 'Character', required: true }, ...g.slots],
    kinds: { class: 'Classes', skill: 'Skills', ...g.kinds },
    metrics: [...(g.numbers ? [metric('multiplier', 'Damage of the main skill from item texts (×)', 1, 'estimated')] : []), metric('matches', 'Powers that name the main skill', 0, 'calculated'), ...(g.numbers ? [metric('set_bonuses', 'Active set bonuses', 0, 'calculated')] : [metric('boosts', 'Powers that raise the damage of the main skill or of any skill', 0, 'calculated'), metric('guards', 'Powers that protect you', 0, 'calculated')])],
    formulas: [{ id: 'mentions', name: 'Matching powers', expression: 'Number of item powers and active set bonuses whose text names the main skill', provenance: 'calculated', sourceUrl: g.sourceUrl, variables: [{ symbol: 'names', meaning: 'The name of the skill appears in the text' }] },
      ...(g.numbers ? [{ id: 'multiplier', name: 'Damage from item texts', expression: 'Π (1 + damage bonus ÷ 100)', provenance: 'estimated' as const, sourceUrl: g.sourceUrl, variables: [{ symbol: 'damage bonus', meaning: 'The percentage each text states, for the main skill or for any skill. Conditions are taken as met, with one stack' }] }] : [])],
    derive(_t, ctx) {
      const skill = ctx.equipped.skill?.id, sets = active(ctx), all: Power[] = [...Object.values(ctx.equipped).flatMap((i?: GameItem | null) => (i?.data?.powers as Power[] | undefined) ?? []), ...sets.flat()]
      const mine = all.filter((p) => !p.s.length || (skill && p.s.includes(skill)))
      return { matches: skill ? all.filter((p) => p.s.includes(skill)).length : null, ...(g.numbers ? { multiplier: skill ? mine.reduce((n, p) => n * (1 + p.m / 100), 1) : null, set_bonuses: sets.length } : { boosts: mine.filter((p) => p.b).length, guards: Object.values(ctx.equipped).filter((i) => i?.data?.guard).length }) }
    },
  })
}

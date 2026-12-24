import type { CalcContext, CalcResult, CalcStep, FormulaDef, GameAdapter, GameItem, Issue, MetricDef, SlotDef } from '@/core/types'

export type Totals = Record<string, number>
export interface StatDef { id: string; label: string; group: MetricDef['group']; lowerIsBetter?: boolean; digits?: number; objective?: false }
export interface SetDef { name: string; bonuses: Record<string, Totals> }
/**
 * A game whose equipment adds plain numbers together. The adapter says which numbers exist and what follows from the totals.
 * Items may carry in `data`: `classes` (ids of the class items that can use it), `set` (a key of `aux.sets`), `unique` (a key or a list of keys; only one item may carry each).
 */
export interface StatGame extends Pick<GameAdapter, 'slug' | 'adapterVersion' | 'slots' | 'kinds' | 'categories' | 'limitations' | 'browseBy'> {
  sourceUrl: string
  inputs?: GameAdapter['inputs']
  /** Totals shown as they are. */
  stats: StatDef[]
  /** Numbers that follow from the totals. */
  metrics?: MetricDef[]
  formulas?: FormulaDef[]
  statLabels?: Record<string, string>
  /** Slot of the item that `classes` refers to. */
  classSlot?: string
  /** `each`: 2 and 4 pieces give both bonuses. `highest`: the bonus for 4 replaces the one for 2. */
  sets?: 'each' | 'highest'
  /** Adds what does not come from an item: base values, attribute points. */
  base?(ctx: CalcContext): Totals
  /** How much of an item's own stats counts here. */
  read?(item: GameItem, ctx: CalcContext, slot: string): Totals
  derive?(totals: Totals, ctx: CalcContext, steps: CalcStep[]): Record<string, number | null>
  /** Themes for items that have text but no numbers. The count says only that the words appear. */
  focus?: Record<string, { label: string; match: RegExp }>
  fits?(ctx: CalcContext, slot: SlotDef, item: GameItem): boolean
  /** Why `fits` refused, for the reader. */
  refusal?(ctx: CalcContext, slot: SlotDef, item: GameItem): string | null
  rules?(ctx: CalcContext, totals: Totals): Issue[]
  allocation?: GameAdapter['allocation']
}

const keysOf = (item: GameItem | undefined): unknown[] => { const u = item?.data?.unique; return u == null ? [] : Array.isArray(u) ? u : [u] }

export function statGame(g: StatGame): GameAdapter {
  const classSlot = g.classSlot ?? 'class', byId = new Map(g.slots.map((s) => [s.id, s])), ids = g.slots.map((s) => s.id)
  const metrics: MetricDef[] = [
    ...(g.metrics ?? []),
    ...(g.focus ? [{ id: 'focus_matches', label: 'Items that mention the focus', format: 'number' as const, group: 'utility' as const, higherIsBetter: true, provenance: 'calculated' as const, digits: 0, objective: true }] : []),
    ...g.stats.map((s) => ({ id: s.id, label: s.label, format: 'number' as const, group: s.group, higherIsBetter: !s.lowerIsBetter, provenance: 'calculated' as const, digits: s.digits ?? 1, objective: s.objective ?? true, formula: 'total' })),
  ]
  const clash = (ctx: CalcContext, slot: string, item: GameItem) => {
    const keys = keysOf(item)
    return keys.length ? ids.find((id) => id !== slot && keysOf(ctx.equipped[id]).some((k) => keys.includes(k))) : undefined
  }
  const wrongClass = (ctx: CalcContext, slot: string, item: GameItem) => {
    const classes = item.data?.classes as string[] | undefined, own = ctx.equipped[classSlot]
    return slot !== classSlot && !!classes && !!own && !classes.includes(own.id)
  }
  function totals(ctx: CalcContext): Totals {
    const t: Totals = Object.fromEntries(g.stats.map((s) => [s.id, 0])), pieces = new Map<string, number>()
    const add = (o: Totals) => { for (const k in o) t[k] = (t[k] ?? 0) + o[k]! }
    if (g.base) add(g.base(ctx))
    for (const id of ids) {
      const item = ctx.equipped[id]
      if (!item) continue
      add(g.read ? g.read(item, ctx, id) : item.stats)
      const set = item.data?.set
      if (typeof set === 'string') pieces.set(set, (pieces.get(set) ?? 0) + 1)
    }
    if (pieces.size) for (const [id, n] of pieces) {
      const bonuses = (ctx.aux.sets as Record<string, SetDef> | undefined)?.[id]?.bonuses
      if (!bonuses) continue
      const met = Object.keys(bonuses).map(Number).filter((k) => k <= n).sort((a, b) => a - b)
      for (const k of g.sets === 'highest' ? met.slice(-1) : met) add(bonuses[k]!)
    }
    return t
  }
  return {
    slug: g.slug, adapterVersion: g.adapterVersion, slots: g.slots, browseBy: g.browseBy, inputs: [...(g.inputs ?? []), ...(g.focus ? [{ id: 'focus', label: 'Focus', group: 'conditions' as const, type: 'select' as const, default: 'none', options: [{ value: 'none', label: 'None' }, ...Object.entries(g.focus).map(([value, f]) => ({ value, label: f.label }))], help: 'Counts equipped items whose text mentions it. It does not measure how strong they are.' }] : [])], kinds: g.kinds, categories: g.categories, limitations: g.limitations, metrics,
    formulas: [...(g.formulas ?? []), { id: 'total', name: 'Total', expression: 'Total = Σ items + set bonuses', provenance: 'calculated', sourceUrl: g.sourceUrl, variables: [{ symbol: 'Σ items', meaning: 'The value printed on each equipped item' }] }],
    statLabels: { ...Object.fromEntries(g.stats.map((s) => [s.id, s.label])), ...g.statLabels },
    ...(g.allocation && { allocation: g.allocation }),
    accepts: (ctx, slot, item) => !wrongClass(ctx, slot.id, item) && !clash(ctx, slot.id, item) && (g.fits?.(ctx, slot, item) ?? true),
    validate(ctx) {
      const issues: Issue[] = [], seen = new Map<unknown, GameItem>()
      for (const id of ids) {
        const item = ctx.equipped[id]
        if (!item) continue
        const slot = byId.get(id)!, keys = keysOf(item), other = keys.map((k) => seen.get(k)).find(Boolean)
        if (wrongClass(ctx, id, item)) issues.push({ level: 'error', slot: id, message: `${ctx.equipped[classSlot]!.name} cannot use ${item.name}.` })
        else if (other) issues.push({ level: 'error', slot: id, message: other.id === item.id ? `${item.name} is equipped twice.` : `${item.name} and ${other.name} cannot be used together.` })
        else if (g.fits && !g.fits(ctx, slot, item)) issues.push({ level: 'error', slot: id, message: g.refusal?.(ctx, slot, item) ?? `${item.name} cannot be used here.` })
        if (!other) for (const k of keys) seen.set(k, item)
      }
      return g.rules ? [...issues, ...g.rules(ctx, totals(ctx))] : issues
    },
    calculate(ctx): CalcResult {
      const t = totals(ctx), steps: CalcStep[] = [], out: Record<string, number | null> = Object.fromEntries(metrics.map((m) => [m.id, null]))
      for (const s of g.stats) out[s.id] = t[s.id]!
      const focus = g.focus?.[String(ctx.config.inputs.focus)]
      if (g.focus) out.focus_matches = focus ? ids.filter((id) => ctx.equipped[id]?.effects.some((e) => focus.match.test(e))).length : 0
      if (g.derive) Object.assign(out, g.derive(t, ctx, steps))
      return { metrics: out, steps }
    },
  }
}
export const numbered = (prefix: string, label: string, n: number, kinds: string[], group: string): SlotDef[] => Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${i + 1}`, label: `${label} ${i + 1}`, kinds, group }))

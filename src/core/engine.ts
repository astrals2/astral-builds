import type { BuildConfig, CalcContext, CalcResult, GameAdapter, GameItem, InputDef, InputValue, Issue, Option } from './types'

export function defaultConfig(adapter: GameAdapter): BuildConfig {
  return {
    slots: Object.fromEntries(adapter.slots.map((s) => [s.id, null])),
    inputs: Object.fromEntries(adapter.inputs.map((i) => [i.id, i.default])),
  }
}

export function inputOptions(input: InputDef, ctx: CalcContext): Option[] {
  return typeof input.options === 'function' ? input.options(ctx) : (input.options ?? [])
}

function cleanInput(def: InputDef, value: unknown): InputValue {
  if (def.type === 'boolean') return value === true
  if (def.type === 'number') {
    const n = typeof value === 'number' && Number.isFinite(value) ? value : Number(def.default)
    return Math.min(def.max ?? Number.MAX_SAFE_INTEGER, Math.max(def.min ?? -Number.MAX_SAFE_INTEGER, n))
  }
  if (typeof value !== 'string' || value.length > 120) return def.default
  return Array.isArray(def.options) && !def.options.some((o) => o.value === value) ? def.default : value
}

/** Reduce untrusted input to exactly the slots and inputs the adapter declares. */
export function sanitizeConfig(adapter: GameAdapter, raw: Partial<BuildConfig> | null | undefined): BuildConfig {
  const slots = (raw?.slots ?? {}) as Record<string, unknown>, inputs = (raw?.inputs ?? {}) as Record<string, unknown>
  const own = (o: Record<string, unknown>, k: string) => (Object.hasOwn(o, k) ? o[k] : undefined)
  return {
    slots: Object.fromEntries(adapter.slots.map((s) => {
      const id = own(slots, s.id)
      return [s.id, typeof id === 'string' && id.length > 0 && id.length <= 120 ? id : null]
    })),
    inputs: Object.fromEntries(adapter.inputs.map((i) => [i.id, cleanInput(i, own(inputs, i.id))])),
  }
}

export type ItemIndex = Map<string, GameItem>
export const indexItems = (items: Iterable<GameItem>): ItemIndex => new Map(Array.from(items, (i) => [i.id, i]))

export function contextFrom(config: BuildConfig, index: ItemIndex, aux: Record<string, unknown>): CalcContext {
  const equipped: Record<string, GameItem> = {}
  for (const [slot, id] of Object.entries(config.slots)) {
    const item = id ? index.get(id) : undefined
    if (item) equipped[slot] = item
  }
  return { config, equipped, aux }
}
export const buildContext = (config: BuildConfig, items: Iterable<GameItem>, aux: Record<string, unknown>) => contextFrom(config, indexItems(items), aux)

/** Checks that hold for every game, before the adapter's own rules. */
function commonIssues(adapter: GameAdapter, ctx: CalcContext): Issue[] {
  const issues: Issue[] = []
  for (const slot of adapter.slots) {
    const id = ctx.config.slots[slot.id], item = ctx.equipped[slot.id]
    if (id && !item) issues.push({ level: 'error', slot: slot.id, message: `${slot.label}: item "${id}" does not exist in this version of the data.` })
    if (item && !slot.kinds.includes(item.kind)) issues.push({ level: 'error', slot: slot.id, message: `${item.name} cannot go in ${slot.label}.` })
  }
  return issues
}

export interface Evaluation { issues: Issue[]; result: CalcResult }
export function evaluateContext(adapter: GameAdapter, ctx: CalcContext): Evaluation {
  const common = commonIssues(adapter, ctx)
  return { issues: [...common, ...adapter.validate(ctx)], result: adapter.calculate(ctx) }
}
export const evaluate = (adapter: GameAdapter, config: BuildConfig, items: Iterable<GameItem>, aux: Record<string, unknown>) =>
  evaluateContext(adapter, buildContext(config, items, aux))

export interface MetricDelta { id: string; before: number; after: number; absolute: number; relative: number | null; better: boolean | null }
/** Only metrics known on both sides, and only those that moved. */
export function compareResults(adapter: GameAdapter, before: CalcResult, after: CalcResult): MetricDelta[] {
  return adapter.metrics.flatMap((m) => {
    const a = before.metrics[m.id], b = after.metrics[m.id]
    if (a == null || b == null || Math.abs(b - a) < 1e-9) return []
    return [{ id: m.id, before: a, after: b, absolute: b - a, relative: a === 0 ? null : (b - a) / Math.abs(a), better: b > a === m.higherIsBetter }]
  })
}

const MAX_LINK = 8000
/** Compact, URL-safe form of a build, so links work without an account or a database row. */
export function encodeBuild(config: BuildConfig): string {
  const s = Object.fromEntries(Object.entries(config.slots).filter(([, v]) => v))
  const bytes = new TextEncoder().encode(JSON.stringify({ s, i: config.inputs }))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function decodeBuild(text: string): BuildConfig | null {
  if (!text || text.length > MAX_LINK) return null
  try {
    const bytes = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    const o = JSON.parse(new TextDecoder().decode(bytes)) as { s?: unknown; i?: unknown }
    const isObject = (v: unknown): v is Record<string, never> => typeof v === 'object' && v !== null && !Array.isArray(v)
    return isObject(o) && isObject(o.s) && isObject(o.i) ? { slots: o.s, inputs: o.i } : null
  } catch { return null }
}

export function formatValue(value: number | null | undefined, format: 'number' | 'percent' | 'multiplier' | 'seconds' = 'number', digits = 1, locale = 'en'): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const n = (v: number, d: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: d }).format(v)
  if (format === 'percent') return `${n(value * 100, digits)}%`
  if (format === 'multiplier') return `×${n(value, 3)}`
  if (format === 'seconds') return `${n(value, 2)} s`
  return n(value, digits)
}

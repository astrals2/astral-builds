/** Contracts shared by every game. Nothing in this file may name a specific game. */

/** How much a number can be trusted. Always shown next to the number. */
export type Provenance = 'official' | 'calculated' | 'estimated' | 'tested' | 'community' | 'unverified'

export type GameStatus = 'available' | 'in_development' | 'awaiting_data' | 'legacy'

export interface GameItem {
  id: string
  kind: string
  name: string
  type?: string
  rarity?: string
  description?: string
  /** Numeric facts, keyed by a stat id the adapter can label. */
  stats: Record<string, number>
  /** Human-readable effects, verbatim facts from the source. */
  effects: string[]
  tags: string[]
  acquisition?: string
  sourceUrl?: string
  /** Game-specific payload only the adapter understands. */
  data?: Record<string, unknown>
}

export interface SourceRef {
  id: string
  name: string
  url: string
  type: 'official_api' | 'public_dataset' | 'community_reference'
  licence: string
  reliability: 'high' | 'medium' | 'low'
  publishedAt?: string
  verifiedAt: string
  notes?: string
}

export interface GameDataset {
  game: string
  version: string
  generatedAt: string
  sources: SourceRef[]
  items: GameItem[]
  /** Tables the formulas need that are not items (growth curves, skill ranks...). */
  aux: Record<string, unknown>
}

export type InputValue = number | string | boolean

export interface BuildConfig {
  slots: Record<string, string | null>
  inputs: Record<string, InputValue>
}

export interface SlotDef {
  id: string
  label: string
  kinds: string[]
  group: string
  required?: boolean
}

export interface InputDef {
  id: string
  label: string
  group: 'attributes' | 'target' | 'conditions'
  type: 'number' | 'boolean' | 'select'
  default: InputValue
  min?: number
  max?: number
  step?: number
  unit?: string
  help?: string
  /** Static options, or options that depend on what is equipped. */
  options?: Option[] | ((ctx: CalcContext) => Option[])
}
export interface Option { value: string; label: string }

export interface MetricDef {
  id: string
  label: string
  /** 'percent' values are stored as fractions (0.25 = 25%). */
  format: 'number' | 'percent' | 'multiplier' | 'seconds'
  group: 'offence' | 'defence' | 'utility' | 'cost'
  higherIsBetter: boolean
  provenance: Provenance
  digits?: number
  /** Can the optimizer target it? */
  objective?: boolean
  /** Formula ids that explain it. */
  formula?: string
}

export interface FormulaDef {
  id: string
  name: string
  expression: string
  variables: { symbol: string; meaning: string }[]
  provenance: Provenance
  sourceUrl: string
  notes?: string
}

export interface Issue { level: 'error' | 'warning'; slot?: string; message: string }

export interface CalcStep { label: string; value: number; format?: MetricDef['format']; detail?: string }

export interface CalcResult {
  metrics: Record<string, number | null>
  /** Ordered intermediate values so a reader can follow the result. */
  steps: CalcStep[]
  /** Optional curve, e.g. damage dealt over time. */
  series?: { xLabel: string; yLabel: string; points: [number, number][] }
}

export interface CalcContext {
  config: BuildConfig
  /** Equipped items by slot id. Unknown ids are absent. */
  equipped: Record<string, GameItem>
  aux: Record<string, unknown>
}

export interface Allocation { inputs: { id: string; min: number; max: number }[]; total: number }

export interface GameAdapter {
  slug: string
  /** Bump whenever a formula changes: saved builds record it. */
  adapterVersion: string
  slots: SlotDef[]
  inputs: InputDef[]
  metrics: MetricDef[]
  formulas: FormulaDef[]
  /** `browse: false`: the label says nothing on its own, so the category gets no page. */
  categories: { id: string; label: string; browse?: false }[]
  /** Settings with a page of builds for each value, such as the class. The default is a setting called `class`. */
  browseBy?: string[]
  kinds: Record<string, string>
  statLabels: Record<string, string>
  /** What this game's maths does not cover. Always shown to the reader. */
  limitations: string[]
  validate(ctx: CalcContext): Issue[]
  calculate(ctx: CalcContext): CalcResult
  /** Can this item go in this slot, given the rest? Cheap filter used by pickers and the optimizer. */
  accepts?(ctx: CalcContext, slot: SlotDef, item: GameItem): boolean
  /** Points the optimizer may redistribute, if the game has a point budget. */
  allocation?(ctx: CalcContext): Allocation | null
}

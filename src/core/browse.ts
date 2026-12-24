import type { GameAdapter, GameItem, SlotDef } from './types'

/** Where a build keeps the value: its category, a setting, or a slot. */
export type From = 'category' | 'inputs' | 'slots'
export interface Key { id: string; from: From }
export interface FacetValue { value: string; slug: string; label: string }
/** One way to split a game's builds, such as by class. Each value can have a page. */
export interface Facet extends Key { from: 'category' | 'inputs'; label: string; values: FacetValue[] }

export const slugOf = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const NO_CHOICE = new Set(['none', 'any', 'all'])

/** The category, then the settings the adapter names in `browseBy`. Without it, a setting called `class`. */
export function facetsOf(a: GameAdapter): Facet[] {
  const value = (value: string, label: string): FacetValue => ({ value, label, slug: slugOf(label) })
  return [
    { id: 'category', from: 'category', label: 'Category', values: a.categories.filter((c) => c.browse !== false).map((c) => value(c.id, c.label)) },
    ...(a.browseBy ?? ['class']).flatMap((id): Facet[] => {
      const i = a.inputs.find((x) => x.id === id)
      return i && Array.isArray(i.options) ? [{ id, from: 'inputs', label: i.label, values: i.options.filter((o) => !NO_CHOICE.has(o.value.toLowerCase())).map((o) => value(o.value, o.label)) }] : []
    }),
  ]
}
export function facetValue(a: GameAdapter, id: string, slug: string): { facet: Facet; value: FacetValue } | null {
  const facet = facetsOf(a).find((f) => f.id === id), value = facet?.values.find((v) => v.slug === slug)
  return facet && value ? { facet, value } : null
}
/** The slots whose item a build is about: a character, a class, a weapon. */
export const subjectSlots = (a: GameAdapter): SlotDef[] => a.slots.filter((s) => s.required)

/** One build has its own page already, and a value that nearly every build shares repeats the page of the game. */
export const isHub = (builds: number, total: number) => builds >= 2 && builds <= total * 0.9
const PROSE = 60
/** A table of numbers alone, with no text and no build that uses the item, stays on the site but out of the index. */
export const worthIndexing = (i: GameItem, builds: number) => builds > 0 || [...i.effects, i.description ?? '', i.acquisition ?? ''].join(' ').trim().length >= PROSE

/** What the query of a list asks for. Names we do not know, such as those trackers add, change nothing. */
export function listing(query: Record<string, string | string[] | undefined>, filters: readonly string[]) {
  const first = (k: string) => { const v = query[k]; return (Array.isArray(v) ? v[0] : v) ?? '' }
  const page = Math.min(10_000, Math.max(1, Math.trunc(Number(first('page'))) || 1))
  return { page, filtered: filters.some((k) => first(k).trim() !== ''), query: page > 1 ? `?page=${page}` : '' }
}

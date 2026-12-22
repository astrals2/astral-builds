import type { GameAdapter } from '@/core/types'
import { numbered, statGame } from './shared/stat-game'

/** A game described by data alone, for sources that are tables of items with numbers that add up. */
export interface Recipe {
  slug: string
  name: string
  section: string
  source: { name: string; url: string; licence: string; reliability: 'high' | 'medium' | 'low'; notes: string }
  /** Numbers the builds compare: id and label. */
  stats: Record<string, string>
  tables: {
    /** `wikitable`: the tables of a MediaWiki page, from `api.php?action=parse&prop=wikitext&format=json`. See scripts/ingest/wikitable.ts. */
    kind: string; label: string; 
    /** One address or several. */
    url: string | string[]
    /** `html`: tables of a page, by heading. `page`: one page for each item, by label; its title is `name`. */
    format: 'json' | 'csv' | 'yaml' | 'wikitable' | 'html' | 'page'
    /** Fields whose text is shown as the item's effects, and the field saying how to get it. */
    effects?: string[]; acquisition?: string
    /** Dotted path to the list, or to the object keyed by id, inside the file. */
    at?: string
    /** Fields, as dotted paths. `key` is the key of a keyed object. */
    id: string; name: string
    stats: Record<string, string>
    /** Field naming who can use the item: names or ids of the `subject` kind. */
    classes?: string
    where?: Record<string, (string | number | boolean)[]>
    /** Rows to drop, such as those whose price shows the player cannot have them. */
    except?: Record<string, (string | number | boolean)[]>
    /** Rows written in the recipe itself, such as the list of weapon types. Names only, never numbers. */
    rows?: Record<string, string>[]
    /** Fixed fields added to every row, such as the type of all items on one page. */
    set?: Record<string, string>
    /** True when the game lets one item fill several slots. */
    repeat?: boolean
  }[]
  slots: { id: string; label: string; kind: string; count?: number; required?: boolean }[]
  /** Kind each build is about, such as class or character. */
  subject?: string
  limitations: string[]
}

export const recipeGame = (r: Recipe): GameAdapter => statGame({
  slug: r.slug, adapterVersion: '1.0.0', sourceUrl: r.source.url, ...(r.subject && { classSlot: r.slots.find((s) => s.kind === r.subject)!.id }),
  slots: r.slots.flatMap((s) => (s.count ?? 1) > 1 ? numbered(s.id, s.label, s.count!, [s.kind], s.label) : [{ id: s.id, label: s.label, kinds: [s.kind], group: s.label, required: s.required ?? false }]),
  kinds: Object.fromEntries(r.tables.map((t) => [t.kind, t.label])), categories: [{ id: 'statistic', label: 'Best by statistic' }],
  limitations: [...r.limitations, 'Only the listed numbers are added together. Effects described in text are not counted.'],
  stats: Object.entries(r.stats).map(([id, label]) => ({ id, label, group: 'utility' as const })),
})

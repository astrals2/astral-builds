import type { StatDef, Totals } from './stat-game'
import { statGame } from './stat-game'

/** Souls games for which only armour data is available. */
export function armourGame(g: { slug: string; url: string; physical: string[]; elements: string[]; stats: [string, string][]; load: string }) {
  const mean = (t: Totals, keys: string[]) => keys.reduce((n, k) => n + (t[k] ?? 0), 0) / keys.length, avg = (id: string, label: string) => ({ id, label, format: 'number' as const, group: 'defence' as const, higherIsBetter: true, provenance: 'calculated' as const, digits: 1, objective: true, formula: 'average' })
  return statGame({
    slug: g.slug, adapterVersion: '1.0.0', sourceUrl: g.url,
    slots: [['head', 'Head'], ['chest', 'Chest'], ['arms', 'Arms'], ['legs', 'Legs']].map(([id, label]) => ({ id: id!, label: label!, kinds: [id!], group: 'Armour' })),
    kinds: { head: 'Head', chest: 'Chest', arms: 'Arms', legs: 'Legs' }, categories: [{ id: 'light', label: 'Light armour' }, { id: 'medium', label: 'Medium armour' }, { id: 'heavy', label: 'Heavy armour' }],
    limitations: ['The source has armour only: no weapons, shields, rings or spells, so there is no damage here.', 'Every piece is at its highest upgrade in the source.', 'Defence that comes from your level is not included.', g.load],
    stats: [...g.stats.map(([id, label]): StatDef => ({ id, label, group: 'defence' })), { id: 'weight', label: 'Weight', group: 'utility', lowerIsBetter: true, objective: false }],
    metrics: [...(g.physical.length > 1 ? [avg('physical_average', 'Average physical defence')] : []), avg('elemental', 'Average elemental defence'), avg('resistances', 'Average of poison, bleed and curse resistance')],
    formulas: [{ id: 'average', name: 'Average', expression: 'Sum of the totals ÷ how many there are', provenance: 'calculated', sourceUrl: g.url, variables: [{ symbol: 'totals', meaning: 'The totals of the equipped pieces for each damage type or resistance' }] }],
    derive: (t) => ({ ...(g.physical.length > 1 && { physical_average: mean(t, g.physical) }), elemental: mean(t, g.elements), resistances: mean(t, ['poison', 'bleed', 'curse']) }),
  })
}

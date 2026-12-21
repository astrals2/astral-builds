import type { CalcStep, GameAdapter, GameItem, Issue } from '@/core/types'

const WEAPONS = ['kinetic', 'energy', 'power'], ARMOUR = ['helmet', 'gauntlets', 'chest', 'legs', 'class-item']
const STATS = ['weapons', 'health', 'class', 'grenade', 'super', 'melee'] as const
const FRAGMENTS = Array.from({ length: 5 }, (_, i) => `fragment-${i + 1}`), ASPECTS = ['aspect-1', 'aspect-2']
const cap = (s: string) => s.split('-').map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ')
const opts = (list: string[]) => list.map((v) => ({ value: v, label: v }))

function matches(item: GameItem, inputs: Record<string, unknown>): string | null {
  const cls = item.data?.cls, element = item.data?.element
  if (cls && cls !== inputs.class) return `${item.name} is for ${String(cls)}s.`
  if (element && element !== inputs.subclass) return `${item.name} needs a ${String(element)} subclass.`
  return null
}
export const destiny2: GameAdapter = {
  slug: 'destiny-2', adapterVersion: '1.0.0',
  slots: [
    ...WEAPONS.map((id) => ({ id, label: `${cap(id)} exotic`, kinds: [id], group: 'Exotic weapon' })), ...ARMOUR.map((id) => ({ id, label: `${cap(id)} exotic`, kinds: [id], group: 'Exotic armour' })),
    { id: 'super', label: 'Super', kinds: ['super'], group: 'Subclass' }, ...ASPECTS.map((id, i) => ({ id, label: `Aspect ${i + 1}`, kinds: ['aspect'], group: 'Subclass' })), ...FRAGMENTS.map((id, i) => ({ id, label: `Fragment ${i + 1}`, kinds: ['fragment'], group: 'Subclass' })),
  ],
  inputs: [
    { id: 'class', label: 'Class', group: 'conditions', type: 'select', default: 'Warlock', options: opts(['Titan', 'Hunter', 'Warlock']) },
    { id: 'subclass', label: 'Subclass', group: 'conditions', type: 'select', default: 'Prismatic', options: opts(['Prismatic', 'Solar', 'Arc', 'Void', 'Stasis', 'Strand']) },
    ...STATS.map((s) => ({ id: `stat_${s}`, label: `${cap(s)} from armour`, group: 'attributes' as const, type: 'number' as const, default: 70, min: 0, max: 200 })),
  ],
  metrics: [
    ...STATS.map((s) => ({ id: `stat_${s}`, label: cap(s), format: 'number' as const, group: (s === 'health' ? 'defence' : 'utility') as 'defence' | 'utility', higherIsBetter: true, provenance: 'calculated' as const, objective: true, digits: 0, formula: 'stats' })),
    { id: 'stat_total', label: 'Total stats', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'calculated', objective: true, digits: 0, formula: 'stats' },
    { id: 'fragment_slots', label: 'Fragment slots', format: 'number', group: 'utility', higherIsBetter: true, provenance: 'official', objective: true, digits: 0 },
    { id: 'fragments_used', label: 'Fragments equipped', format: 'number', group: 'cost', higherIsBetter: false, provenance: 'calculated', digits: 0 },
  ],
  formulas: [{ id: 'stats', name: 'Character stats', expression: 'Stat = clamp(Armour + Σ Fragment, 0, 200)', provenance: 'calculated', sourceUrl: 'https://bungie-net.github.io/', variables: [{ symbol: 'Armour', meaning: 'Total you enter for your armour and mods' }, { symbol: 'Fragment', meaning: 'Bonus or penalty listed in the manifest' }] }],
  categories: [{ id: 'raid', label: 'Raid' }, { id: 'dungeon', label: 'Dungeon' }, { id: 'pvp', label: 'Crucible' }, { id: 'solo', label: 'Solo' }, { id: 'ability', label: 'Ability' }, { id: 'support', label: 'Support' }],
  kinds: { kinetic: 'Kinetic exotics', energy: 'Energy exotics', power: 'Power exotics', helmet: 'Exotic helmets', gauntlets: 'Exotic gauntlets', chest: 'Exotic chest armour', legs: 'Exotic leg armour', 'class-item': 'Exotic class items', super: 'Supers', aspect: 'Aspects', fragment: 'Fragments' },
  statLabels: { fragment_slots: 'Fragment slots', ...Object.fromEntries(STATS.map((s) => [`stat_${s}`, `${cap(s)} bonus`])) },
  limitations: ['Damage is unavailable: Bungie does not publish the damage formula, and the manifest holds no damage values.', 'Legendary gear, perks, armour mods and artifact mods are not in the dataset yet.', 'What each stat does at each value is not modelled.'],
  accepts(ctx, slot, item) {
    if (matches(item, ctx.config.inputs)) return false
    if (item.kind === 'fragment' || item.kind === 'aspect') return ![...ASPECTS, ...FRAGMENTS].some((id) => id !== slot.id && ctx.equipped[id]?.id === item.id)
    const group = WEAPONS.includes(slot.id) ? WEAPONS : ARMOUR.includes(slot.id) ? ARMOUR : []
    return !group.some((id) => id !== slot.id && ctx.equipped[id])
  },
  validate(ctx) {
    const issues: Issue[] = [], count = (ids: string[]) => ids.filter((id) => ctx.equipped[id])
    if (count(WEAPONS).length > 1) issues.push({ level: 'error', slot: count(WEAPONS)[1], message: 'Only one exotic weapon can be equipped.' })
    if (count(ARMOUR).length > 1) issues.push({ level: 'error', slot: count(ARMOUR)[1], message: 'Only one exotic armour piece can be equipped.' })
    const seen = new Set<string>()
    for (const [slot, item] of Object.entries(ctx.equipped)) {
      const why = matches(item, ctx.config.inputs)
      if (why) issues.push({ level: 'error', slot, message: why })
      if (seen.has(item.id)) issues.push({ level: 'error', slot, message: `${item.name} is equipped twice.` })
      seen.add(item.id)
    }
    const room = ASPECTS.reduce((n, id) => n + (ctx.equipped[id]?.stats.fragment_slots ?? 0), 0), used = count(FRAGMENTS).length
    if (used > room) issues.push({ level: 'error', slot: count(FRAGMENTS)[room], message: `Your aspects give ${room} fragment slots, and ${used} are in use.` })
    return issues
  },
  calculate(ctx) {
    const metrics: Record<string, number | null> = {}, steps: CalcStep[] = []
    let total = 0
    for (const s of STATS) {
      const id = `stat_${s}`, bonus = FRAGMENTS.reduce((n, f) => n + (ctx.equipped[f]?.stats[id] ?? 0), 0), v = Math.max(0, Math.min(200, Number(ctx.config.inputs[id]) + bonus))
      metrics[id] = v; total += v
      if (bonus) steps.push({ label: `${cap(s)} from fragments`, value: bonus })
    }
    metrics.stat_total = total
    metrics.fragment_slots = ASPECTS.reduce((n, id) => n + (ctx.equipped[id]?.stats.fragment_slots ?? 0), 0)
    metrics.fragments_used = FRAGMENTS.filter((id) => ctx.equipped[id]).length
    return { metrics, steps }
  },
}

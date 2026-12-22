import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'doublecarlos/carlos-carlos-nw-builder', url = `https://github.com/${REPO}`
type When = { toggle?: string; equipped?: { tag?: string; item?: string; atLeast?: number }; bonusOccurrences?: { atLeast?: number; exactly?: number }; enemies?: { atLeast?: number; exactly?: number } } & Record<string, unknown>
interface Grant { when?: When; stats?: Record<string, number>; scale?: unknown; problem?: unknown; dynamicStats?: unknown }
interface Row { id: string; name: string; filter: string; quality?: string; allowedClass?: string[]; bonuses?: string[]; tags?: string[]; shortDescription?: string; longDescription?: string; hideFromPicker?: boolean; dynamicStats?: unknown; defaultParams?: Record<string, string>; [stat: string]: unknown }
const KIND: Record<string, string> = {
  paragon: 'class', race: 'race', gear_head: 'head', gear_armor: 'armor', gear_arms: 'arms', gear_weapon_mainhand: 'mainhand', gear_weapon_offhand: 'offhand', gear_boots: 'boots', gear_neck: 'neck', gear_ring: 'ring', gear_waist: 'waist', gear_shirt: 'shirt', gear_pants: 'pants',
  enchantment_offense: 'offence-enchantment', enchantment_defense: 'defence-enchantment', enchantment_utility: 'utility-enchantment', combat_enchant_offense: 'combat-offence', combat_enchant_defense: 'combat-defence', enchantment_bonus: 'bonus-enchantment',
  artifact: 'artifact', companion_equip: 'companion-gear', companion_power: 'companion-power', companion_enhancement: 'companion-enhancement', mount_equip: 'mount-power',
}
const LABEL: Record<string, string> = { power: 'Power', acc: 'Accuracy', ca: 'Combat Advantage', strike: 'Critical Strike', severity: 'Critical Severity', forte: 'Forte', defense: 'Defense', awareness: 'Awareness', crit_avoid: 'Critical Avoidance', deflect: 'Deflect', deflect_sev: 'Deflect Severity' }

/** The part of a bonus that is always on. Procs, stacks and anything that depends on the party stay out. */
function grant(g: Grant, picks: boolean): { stats: Record<string, number>; min?: number; exact?: number; tag?: string; item?: string; enemies?: [number, number] } | null {
  if (picks || !g.stats || g.scale || g.problem) return null
  const { toggle, equipped, bonusOccurrences: n, enemies, ...rest } = g.when ?? {}
  if (Object.keys(rest).length || (toggle && toggle !== 'combat') || (equipped && (equipped.atLeast ?? 1) > 1)) return null
  return { stats: g.stats, ...(n?.atLeast && { min: n.atLeast }), ...(n?.exactly && { exact: n.exactly }), ...(equipped?.tag && { tag: equipped.tag }), ...(equipped?.item && { item: slugify(equipped.item) }), ...(enemies && { enemies: [enemies.atLeast ?? enemies.exactly ?? 0, enemies.exactly ?? 99] as [number, number] }) }
}

export async function neverwinter(): Promise<GameDataset> {
  const [rows, rawBonuses, vocabulary, head] = await Promise.all([
    getText(raw(REPO, 'HEAD', 'data/db-items.json')).then((t) => JSON.parse(t) as Row[]), getText(raw(REPO, 'HEAD', 'data/db-bonuses.json')).then((t) => JSON.parse(t) as { id: string; name: string; inputs?: unknown; grants: Grant[] }[]),
    getText(raw(REPO, 'HEAD', 'data/vocabulary.json')).then((t) => JSON.parse(t) as { filters: Record<string, { defaultMaxCopies?: number }> }), commit(REPO, 'HEAD'),
  ])
  const known = new Map(rawBonuses.map((b) => [b.id, { name: clean(b.name, 80), all: b.grants.filter((g) => !g.problem).length, grants: b.grants.flatMap((g) => grant(g, !!b.inputs) ?? []) }])), used = new Set<string>(), items: GameItem[] = []
  const paragons = rows.filter((r) => r.filter === 'paragon'), classOf = (c: string) => paragons.filter((p) => p.allowedClass?.includes(c)).map((p) => slugify(p.name))
  for (const r of rows) {
    const kind = KIND[r.filter]
    if (!kind || r.hideFromPicker || r.dynamicStats || /^(Generic|Max) /.test(r.name)) continue // the last two are stand-ins of the tool, not items
    const name = clean(r.name, 80), id = r.filter === 'paragon' ? slugify(r.name) : slugify(r.id), stats: Record<string, number> = {}
    // Percentages are stored as fractions; the site shows them as percentages.
    for (const [k, v] of Object.entries(r)) if (typeof v === 'number' && k !== 'maxCopies') { const flat = k in LABEL || ['il', 'combined_rating', 'base_damage_flat', 'hit_points', 'inc_healing', 'out_healing', 'control_bonus', 'control_resist', 'gold', 'glory'].includes(k); stats[k] = flat ? v : Math.round(v * 1e6) / 1e4 }
    const mine = (r.bonuses ?? []).filter((b) => known.has(b)), missing = mine.filter((b) => known.get(b)!.grants.length < known.get(b)!.all)
    mine.forEach((b) => used.add(b))
    const parts = Object.keys(LABEL).filter((k) => r[k]).map((k) => LABEL[k]), text = clean((r.shortDescription ?? r.longDescription ?? '').replace(/\s+/g, ' '), 600), slots = (r.tags ?? []).filter((t) => t.startsWith('companion_power:')).map((t) => t.slice(16)), p = r.defaultParams
    items.push({
      id, kind, name: parts.length && kind !== 'class' && kind !== 'race' ? clean(`${name} (${parts.join(', ')})`, 120) : name, sourceUrl: url, ...(r.quality && { rarity: r.quality }), tags: [...slots], stats,
      effects: [...(text ? [text] : []), ...mine.map((b) => `Bonus: ${known.get(b)!.name}`), ...(missing.length ? [`Not counted here: ${missing.map((b) => known.get(b)!.name).join(', ')} needs a proc, stacks or a party`] : [])],
      data: { ...(r.allowedClass && kind !== 'class' && { classes: r.allowedClass.flatMap(classOf) }), ...(vocabulary.filters[r.filter]?.defaultMaxCopies === 1 && { unique: id }), ...(mine.length && { bonuses: mine }), ...(r.tags?.length && { tags: r.tags }), ...(p && { role: p['options.role'], forte: [p['options.forte1'], p['options.forte2a'], p['options.forte2b']] }), ...(p && { base: r.allowedClass![0] }) },
    })
  }
  return { game: 'neverwinter', version: `Carlos Carlos NW Builder data of ${head.date}`, generatedAt: new Date().toISOString(), aux: { bonuses: Object.fromEntries([...used].sort().map((id) => [id, { name: known.get(id)!.name, grants: known.get(id)!.grants }])) }, items: uniqueIds(items.filter((i) => !(i.data!.classes as string[] | undefined) || (i.data!.classes as string[]).length)),
    sources: [{ id: 'nw-builder', name: 'Carlos Carlos NW Builder', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Cryptic Studios / Wizards of the Coast', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Kept by hand for a build calculator. It holds the gear its author entered, not every item in the game, and has no Ranger, Rogue or Paladin paragons.' }] }
}

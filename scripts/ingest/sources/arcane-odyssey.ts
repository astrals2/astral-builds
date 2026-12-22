import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'gorewood/arcane-optimizer', url = `https://github.com/${REPO}`
interface Row { id: string; name: string; stats: Record<string, number>; setName?: string; slot: string; baseStats: Record<string, number>; socketCount: number; atlanteanOnly?: boolean; source?: string; variants?: Record<string, Record<string, number>>; grantsSocket?: boolean; incompatibleWith?: string[]; atlanteanBehavior?: { insanity: number } }

export async function arcaneOdyssey(): Promise<GameDataset> {
  const at = async (f: string) => JSON.parse(await getText(raw(REPO, 'HEAD', `src/data/${f}.json`))) as Row[]
  const [equipment, enchantments, modifiers, gems, head] = await Promise.all([at('equipment'), at('enchantments'), at('modifiers'), at('gems'), commit(REPO, 'HEAD')])
  const base = { sourceUrl: url, tags: [] as string[], effects: [] as string[] }, title = (s: string) => s[0]!.toUpperCase() + s.slice(1), items: GameItem[] = []
  const magics = [...new Set(equipment.flatMap((e) => Object.keys(e.variants ?? {})))].sort()
  for (const m of magics) items.push({ ...base, id: `magic-${m}`, kind: 'magic', name: `${title(m)} magic`, stats: {} })
  for (const e of equipment) {
    const kind = e.slot.startsWith('accessory') ? 'accessory' : e.slot, one = { 'accessory-H': 'helmet', 'accessory-A': 'amulet' }[e.slot]
    // The source states for most pieces whether they are always found as Atlantean. Where it does not, its own search allows nothing else.
    const make = (id: string, name: string, stats: Record<string, number>, classes?: string[]): GameItem => ({ ...base, id, kind, name: clean(name, 80), type: one ? title(one) : title(kind), effects: e.source ? [`From: ${clean(e.source, 200)}`] : [], stats, data: { sockets: e.socketCount, ...(e.atlanteanOnly !== false && { atlantean: true }), unique: [e.id, ...(one ? [one] : [])], ...(e.setName && { from: clean(e.setName, 80) }), ...(classes && { classes }) } })
    if (e.variants) for (const [m, s] of Object.entries(e.variants)) items.push(make(slugify(`${e.id} ${m}`), `${e.name} (${title(m)})`, { ...e.baseStats, ...s }, [`magic-${m}`]))
    else items.push(make(slugify(e.id), e.name, e.baseStats))
  }
  for (const e of enchantments) items.push({ ...base, id: `enchantment-${e.id}`, kind: 'enchantment', name: e.name, stats: e.stats, ...(e.incompatibleWith?.includes('atlantean') && { data: { clash: true } }) })
  for (const m of modifiers) items.push({ ...base, id: `modifier-${m.id}`, kind: 'modifier', name: m.name, stats: m.atlanteanBehavior ? { insanity: m.atlanteanBehavior.insanity } : m.stats, ...(m.grantsSocket && { data: { socket: true }, effects: ['Adds one gem socket'] }), ...(m.atlanteanBehavior && { data: { atlantean: true }, effects: ['Adds the first of power, defence, size, dexterity, range and haste that the piece does not have'] }) })
  for (const g of gems) items.push({ ...base, id: `gem-${g.id}`, kind: 'gem', name: g.name, stats: g.stats })
  return { game: 'arcane-odyssey', version: `Arcane Odyssey Armor Optimizer data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'arcane-optimizer', name: 'Arcane Odyssey Armor Optimizer', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Vetex', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Armour, accessories, enchantments, modifiers and gems at level 170. Written by hand by a player.' }] }
}

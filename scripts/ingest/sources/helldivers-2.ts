import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { helldivers2 as older } from './helldivers'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'damiascus/helldivers-hub-loadout-data', url = `https://github.com/${REPO}`
interface Row { name: string; description?: string; 'sub-category'?: string; category?: string; stats?: Record<string, number>; traits?: string; warbond?: string; passive?: string; 'passive-description'?: string; effect?: string; 'cooldown-time'?: number; uses?: number; 'descriptive-name'?: string }
const STAT: Record<string, string> = { damage: 'damage', capacity: 'capacity', recoil: 'recoil', 'fire rate': 'fire_rate', 'damage/sec': 'dps', penetration: 'penetration', 'outer radius': 'outer_radius', 'fuse time': 'fuse_time', 'attack speed': 'attack_speed', 'damage (flechette)': 'damage' }

export async function helldivers2(): Promise<GameDataset> {
  const [text, head, old] = await Promise.all([getText(raw(REPO, 'HEAD', 'loadoutData.json')), commit(REPO, 'HEAD'), older()])
  const d = JSON.parse(text) as Record<string, Row[]>, base = { sourceUrl: url, tags: [] as string[] }, items: GameItem[] = []
  const traits = (r: Row) => (r.traits ?? '').split(',').map((t) => clean(t, 60).replace('Inceni', 'Incendiary').replace('Armour', 'Armor')).filter((t) => t && t !== 'Hellpod')
  const effects = (r: Row, main: string | undefined) => { const t = traits(r), body = clean((main ?? '').replace(/""/g, '"').replace(/Â/g, ''), 900); return [...(t.length ? [`Traits: ${t.join(', ')}`] : []), ...(body ? [body] : [])] }
  // The source writes -1 for no limit.
  const stats = (r: Row) => Object.fromEntries(Object.entries(r.stats ?? {}).flatMap(([k, v]) => (STAT[k] && typeof v === 'number' && v >= 0 ? [[STAT[k]!, v]] : [])))
  for (const [table, kind] of [['Primary Weaponry', 'primary'], ['Secondary Weaponry', 'secondary'], ['Grenades', 'grenade']] as const)
    for (const r of d[table]!) items.push({ ...base, id: slugify(r.name), kind, name: clean(r.name, 80), type: clean(r['sub-category'] || 'Throwable', 60), tags: r.warbond && r.warbond !== 'None' ? [clean(r.warbond, 60)] : [], effects: effects(r, r.description), stats: stats(r) })
  // Real pieces of armour come from an older dataset. Passives newer than it are offered as "any armour with" that passive.
  const plain = (s: string) => slugify(s).replace(/-/g, ''), text_ = new Map(d['Armor Passives']!.map((r) => [plain(r.passive!), clean(`${r.passive}: ${r['passive-description']}`, 900)])), had = new Set<string>()
  for (const i of old.items) if (i.kind === 'armor') { const key = plain(i.tags![0] ?? ''); had.add(key); items.push({ ...i, effects: [text_.get(key) ?? i.effects[0]!].filter(Boolean) }) }
  for (const r of d['Armor Passives']!) if (!had.has(plain(r.passive!))) items.push({ ...base, id: slugify(`armour with ${r.passive}`), kind: 'armor', name: clean(`Any armour with ${r.passive}`, 80), effects: [text_.get(plain(r.passive!))!], stats: {}, tags: [clean(r.passive!, 60)] })
  for (const r of d.Boosters!) items.push({ ...base, id: slugify(r.name), kind: 'booster', name: clean(r.name, 80), effects: effects(r, r.effect), stats: {} })
  for (const r of d.Stratagems!) {
    const type = clean(r['sub-category'] ?? '', 60).replace(/^Support Weapons$/, 'Support Weapon'), name = clean(r.name, 80), all = effects(r, r.description), worn = type === 'Backpack' || /\bBackpack\b/.test(r.traits ?? '') || /support backpack/i.test(r.description ?? ''), limited = (r.uses ?? -1) > 0
    items.push({ ...base, id: slugify(name), kind: 'stratagem', name, type, tags: r['descriptive-name'] && r['descriptive-name'] !== r.name ? [clean(r['descriptive-name'], 80)] : [], effects: [...all, `Cooldown ${r['cooldown-time']} s${limited ? `, ${r.uses} uses${type === 'Eagle' ? ' before rearming' : ''}` : ''}`], stats: { cooldown: r['cooldown-time'] ?? 0 }, data: { unique: slugify(name), ...(worn && { backpack: true }), ...(type === 'Support Weapon' && { support: true }) } })
  }
  return { game: 'helldivers-2', version: `Helldivers Hub data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'helldivers-hub', name: 'Helldivers Hub Loadout Data', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Arrowhead Game Studios / Sony Interactive Entertainment', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Kept by hand for helldivers-hub.com and offered to other sites. Stratagems have no damage numbers.' }, { ...old.sources[0]!, notes: 'Used only for pieces of armour. Last changed on 2025-02-07.' }] }
}

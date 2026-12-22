import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'natan-dot-com/Terraria-Dataset', url = 'https://terraria.wiki.gg/'
type Row = Record<string, unknown> & { Name: string }
const num = (v: unknown) => Number(/-?\d+(\.\d+)?/.exec(String(v ?? ''))?.[0] ?? 0)
/** Tooltip sentences that add a plain number whenever the item is worn. */
const TIP: [RegExp, string][] = [[/(\d+)% increased damage(?! taken)/, 'damage_pct'], [/(\d+)% increased (?:melee|ranged|magic|summon|minion) damage/, 'class_damage_pct'], [/(\d+)% increased critical strike chance/, 'crit'], [/(\d+)% increased movement speed/, 'movement'], [/(?:\+|increases defense by )(\d+) defense|increases defense by (\d+)/i, 'defense'], [/(\d+)% increased (?:melee )?attack speed/, 'attack_speed'], [/(\d+)% increased melee speed/, 'attack_speed'], [/increases maximum mana by (\d+)/i, 'mana'], [/increases maximum life by (\d+)/i, 'life']]

export async function terraria(): Promise<GameDataset> {
  const at = (f: string) => getJson<Row[]>(raw(REPO, 'HEAD', `json/items_data/${f}.json`))
  const [weapons, armor, accessories, shields, head] = await Promise.all([at('items_weapon'), at('items_armor'), at('items_accessory'), at('items_shield'), commit(REPO, 'HEAD')])
  const items: GameItem[] = []
  const add = (r: Row, kind: string) => {
    const name = clean(r.Name, 80), tip = clean(Array.isArray(r.Tooltip) ? r.Tooltip.join('. ') : r.Tooltip, 400), stats: Record<string, number> = {}
    const set = (k: string, v: number) => { if (v) stats[k] = (stats[k] ?? 0) + v }
    set('defense', num(r.Defense))
    if (kind === 'weapon') { set('damage', num(r.Damage)); set('crit', num(r['Critical chance'])); const use = num(r['Use time']); if (use) stats.use_time = use }
    else for (const [pattern, stat] of TIP) { const m = pattern.exec(tip); if (m) set(stat, Number(m[1] ?? m[2])) }
    if (!name || (kind === 'weapon' ? !stats.damage || !stats.use_time : !Object.keys(stats).length) || items.some((i) => i.kind === kind && i.name === name)) return
    items.push({ id: slugify(name), kind, name, tags: [], stats, effects: tip ? [tip] : [], sourceUrl: url, data: { rarity: num(r.Rarity), unique: slugify(name), ...(kind === 'weapon' && r.Mana !== undefined && { magic: true }) } })
  }
  // A weapon that stacks is used up when thrown or fired: not a piece of equipment.
  for (const r of weapons) if (num(r['Max stack']) <= 1) add(r, 'weapon')
  for (const r of armor) { const kind = ({ Helmet: 'helmet', Shirt: 'chestplate', Pants: 'leggings' } as Record<string, string>)[String(r['Body slot'])]; if (kind) add(r, kind) }
  for (const r of [...accessories, ...shields]) add(r, 'accessory')
  return { game: 'terraria', version: `Wiki scrape of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'terraria-wiki', name: 'Official Terraria Wiki, through Terraria-Dataset by natan-dot-com', url, type: 'community_reference', licence: 'CC BY-NC-SA (wiki content); MIT (collection scripts). Terraria © Re-Logic', reliability: 'low', publishedAt: head.date, verifiedAt: today(), notes: 'Scraped in early 2022: later game updates are missing. This data file stays under CC BY-NC-SA.' }] }
}

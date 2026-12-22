import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, nums, slugify, today } from '../util'

const HOST = 'https://ddragon.leagueoflegends.com'
/** Stats are read from the text players see, because the numeric block leaves out ability haste, lethality and penetration. */
const STATS: Record<string, string> = {
  'Attack Damage': 'ad', 'Ability Power': 'ap', Health: 'health', Mana: 'mana', Armor: 'armor', 'Magic Resist': 'mr', 'Ability Haste': 'haste', Lethality: 'lethality', 'Move Speed': 'speed', 'Magic Penetration': 'magic_pen',
  '%Attack Speed': 'attack_speed', '%Critical Strike Chance': 'crit', '%Critical Strike Damage': 'crit_damage', '%Armor Penetration': 'armor_pen_pct', '%Magic Penetration': 'magic_pen_pct', '%Move Speed': 'speed_pct',
  '%Life Steal': 'life_steal', '%Omnivamp': 'omnivamp', '%Base Mana Regen': 'mana_regen', '%Base Health Regen': 'health_regen', '%Heal and Shield Power': 'heal_power', '%Tenacity': 'tenacity', 'Adaptive Force': 'adaptive',
}
interface Item { name: string; description: string; into?: string[]; from?: string[]; tags: string[]; maps: Record<string, boolean>; gold: { total: number; purchasable: boolean }; requiredAlly?: string; requiredChampion?: string; inStore?: boolean }
interface Rune { id: number; name: string; shortDesc: string }
interface Champion { id: string; name: string; title: string; tags: string[]; info: Record<string, number>; partype: string; stats: Record<string, number> }

export async function leagueOfLegends(): Promise<GameDataset> {
  const version = (await getJson<string[]>(`${HOST}/api/versions.json`))[0]!, at = `${HOST}/cdn/${version}/data/en_US`
  const [items, champions, runes, spells] = await Promise.all([
    getJson<{ data: Record<string, Item> }>(`${at}/item.json`), getJson<{ data: Record<string, Champion> }>(`${at}/champion.json`),
    getJson<{ name: string; slots: { runes: Rune[] }[] }[]>(`${at}/runesReforged.json`), getJson<{ data: Record<string, { name: string; description: string; cooldown: number[]; modes: string[] }> }>(`${at}/summoner.json`),
  ])
  const out: GameItem[] = [], url = 'https://developer.riotgames.com/docs/lol#data-dragon', seen = new Set<string>()
  for (const c of Object.values(champions.data)) out.push({ id: slugify(c.name), kind: 'champion', name: c.name, type: c.tags[0], effects: [], tags: c.tags, sourceUrl: url, stats: nums(c.stats), data: { leaning: c.info.magic! > c.info.attack! ? 'magic' : 'physical', resource: c.partype } })
  for (const [id, i] of Object.entries(items.data)) {
    // Longer ids are copies for other modes, even when they claim the main map.
    if (id.length > 4 || !i.maps['11'] || !i.gold.purchasable || i.requiredAlly || i.requiredChampion || i.inStore === false || seen.has(i.name)) continue
    const boots = i.tags.includes('Boots')
    if (boots ? !i.from?.length || i.gold.total > 1500 : i.into?.length || i.gold.total < 2000) continue
    seen.add(i.name)
    const block = /<stats>(.*?)<\/stats>/s.exec(i.description)?.[1] ?? '', stats: Record<string, number> = { gold: i.gold.total }
    for (const m of block.matchAll(/<attention>\s*([\d.]+)(%?)\s*<\/attention>\s*([^<]+)/g)) {
      const key = STATS[m[2] + m[3]!.trim()]
      if (key) stats[key] = Number(m[1])
    }
    const rest = i.description.replace(/<stats>.*?<\/stats>/s, ''), named = [...new Set([...rest.matchAll(/<passive>(.*?)<\/passive>/g)].map((m) => clean(m[1])))].filter((p) => p !== 'Grievous Wounds')
    // The shop sells one item of each penetration group. The source has no field for it.
    if (stats.armor_pen_pct || /reduces the target's Armor/.test(rest)) named.push('Armour penetration')
    if (stats.magic_pen_pct || /reduces their Magic Resist/.test(rest)) named.push('Magic penetration')
    out.push({ id: slugify(i.name), kind: boots ? 'boots' : 'item', name: clean(i.name), effects: rest.split(/(?:<br>\s*){2,}/).map((l) => clean(l)).filter(Boolean), tags: i.tags, sourceUrl: url, stats, data: { passives: named } })
  }
  // Items that share a named passive cannot be bought together (Spellblade, Lifeline...).
  const count = new Map<string, number>()
  for (const i of out) for (const p of (i.data?.passives as string[] | undefined) ?? []) count.set(p, (count.get(p) ?? 0) + 1)
  for (const i of out) if (i.kind === 'item') i.data = { unique: [i.id, ...(i.data!.passives as string[]).filter((p) => count.get(p)! > 1)] }
  for (const i of out) if (i.kind === 'boots') i.data = {}
  for (const path of runes) path.slots.forEach((row, n) => { for (const r of row.runes) out.push({ id: slugify(r.name), kind: n === 0 ? 'keystone' : 'rune', name: r.name, type: path.name, effects: [clean(r.shortDesc)], tags: [], stats: {}, sourceUrl: url, data: { path: path.name, row: n } }) })
  for (const s of Object.values(spells.data)) if (s.modes.includes('CLASSIC')) out.push({ id: `spell-${slugify(s.name)}`, kind: 'spell', name: s.name, effects: [clean(s.description)], tags: [], stats: nums({ cooldown: s.cooldown[0] }), sourceUrl: url, data: { unique: slugify(s.name) } })
  return { game: 'league-of-legends', version: `Patch ${version}`, generatedAt: new Date().toISOString(), aux: {}, items: out,
    sources: [{ id: 'riot-data-dragon', name: 'Riot Games Data Dragon', url, type: 'official_api', licence: "Riot Games' Legal Jibber Jabber policy; game data © Riot Games", reliability: 'high', verifiedAt: today(), notes: 'Item and champion values only. Ability scaling is not in this source.' }] }
}

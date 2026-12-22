import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'jonathanavis96/ospulse', url = `https://github.com/${REPO}`, DIR = 'src/main/resources/com/ospulse/combat', NAMES = 'https://github.com/runelite/runelite'
const STATS = ['stab_attack', 'slash_attack', 'crush_attack', 'magic_attack', 'ranged_attack', 'stab_defence', 'slash_defence', 'crush_defence', 'magic_defence', 'ranged_defence', 'strength', 'ranged_strength', 'magic_damage', 'prayer', 'speed']
const SLOT: Record<number, string> = { 0: 'head', 1: 'cape', 2: 'neck', 3: 'weapon', 4: 'body', 5: 'shield', 7: 'legs', 9: 'hands', 10: 'feet', 12: 'ring', 13: 'ammo' }
/** The game data gives a slot for few items. For the others the name says it, or the item is left out. */
const WORDS: [RegExp, string][] = [
  [/\b(?:arrows?|bolts?|javelins?|blessing|bolt rack|atlatl dart)\b/i, 'ammo'], [/\b(?:crossbow|bow|shortbow|longbow|ballista|blowpipe|darts?|thrownaxe|knife|knives|chinchompa|sword|longsword|scimitar|dagger|mace|warhammer|battleaxe|greataxe|axe|maul|halberd|spear|warspear|hasta|staff|wand|sceptre|trident|whip|tentacle|flail|hammers?|claws|rapier|bludgeon|godsword|scythe|partisan|sabre|cudgel|pickaxe|harpoon|blade|lance|crozier)\b/i, 'weapon'],
  [/\b(?:shield|kiteshield|defender|ward|buckler|tome|book|bulwark|spirit shield)\b/i, 'shield'], [/\b(?:helm|helmet|hat|hood|coif|mask|headband|tiara|cowl|faceguard|mitre|circlet|crown|beret|cavalier|bandana|headpiece)\b/i, 'head'], [/\b(?:boots|sandals|shoes|treads|spikes)\b/i, 'feet'], [/\b(?:gloves|gauntlets|vambraces|bracers?|bracelet|vamb|cuffs)\b/i, 'hands'], [/\b(?:ring)\b/i, 'ring'], [/\b(?:amulet|necklace|symbol|stole|pendant|scarf|fury)\b/i, 'neck'], [/\b(?:cape|cloak|assembler|accumulator|attractor|backpack)\b/i, 'cape'],
  [/\b(?:platebody|chainbody|body|top|robetop|leathertop|brassard|chestplate|hauberk|tunic|jacket|torso|garb|cuirass|breastplate|platemail|chestguard|robe \(top\)|robe top)\b/i, 'body'], [/\b(?:platelegs|plateskirt|legs|skirt|robeskirt|leatherskirt|chainskirt|chaps|tassets|bottoms?|cuisse|greaves|leggings|trousers|tasset|robe)\b/i, 'legs'],
]
/** Both hands, read from the name. The game data does not say it. */
const BOTH = /\b(?:bow|shortbow|longbow|ballista|blowpipe|halberd|maul|scythe|claws|greataxe|warspear|spear|2h sword|godsword|bludgeon|felling axe|hammers|anchor|bulwark|macuahuitl|soulreaper|shadow|hallowfell|sulphur blades|colossal blade|saradomin sword|blessed sword|karil's crossbow|ahrim's staff|temotli|chest hammer)\b/i
/** Copies that exist only in a minigame, a past event or a damaged state. */
const COPY = / (?:0|25|50|75|100)$|\((?:kp|p|p\+|p\+\+|l|nz|deadman|broken|damaged|uncharged|inactive|empty|basic|attuned|perfected|beta|bh|wrapped|last man standing)\)|deadman|starter |^corrupted |\bbeta\b|\(unf\)|\blocked\b|^broken |training|^mystery|practice/i

/** Gear of events, minigames, seasonal modes and player-versus-player worlds, by its name inside the game. */
const EVENT = /^(?:DEADMAN|BR|LEAGUE|BETA|DUMMY|FAKE|GAUNTLET|WILDWARS|BH|PVPA|BARBASSAULT|CASTLEWARS|NZONE|MACRO|POH|UNFINISHED|TRAILBLAZER|VESTAS|STATIUS|MORRIGANS|ZURIELS|HUNDRED|EASTER\d*)_|^(?:ECHO_(?!BOOTS))/
/** Items of the two Leagues seasons that carry no mark in their name. */
const league = (id: number) => (id >= 30367 && id <= 30390) || (id >= 30434 && id <= 30573) || (id >= 33243 && id <= 33257)
export async function oldSchoolRunescape(): Promise<GameDataset> {
  const [stats, needs, names, head] = await Promise.all([
    getText(raw(REPO, 'HEAD', `${DIR}/equipment_stats.min.json`)).then((t) => JSON.parse(t) as Record<string, number[]>), getText(raw(REPO, 'HEAD', `${DIR}/equipment_requirements.min.json`)).then((t) => JSON.parse(t) as Record<string, Record<string, number>>),
    getText(raw('runelite/runelite', 'master', 'runelite-api/src/main/java/net/runelite/api/gameval/ItemID.java')), commit(REPO, 'HEAD'),
  ])
  const found = [...names.matchAll(/\/\*\*\s*\n\s*\*\s*(.+?)\s*\n\s*\*\/\s*\n\s*public static final int (\w+) = (\d+);/g)].filter((m) => !EVENT.test(m[2]!) && !league(Number(m[3])))
  const nameOf = new Map(found.map((m) => [m[3]!, clean(m[1]!, 80)])), slots = new Map<string, string>()
  for (const [id, v] of Object.entries(stats)) if (SLOT[v[15]!]) slots.set(nameOf.get(id) ?? '', SLOT[v[15]!]!)
  const best = new Map<string, GameItem>()
  for (const [id, v] of Object.entries(stats)) {
    const name = nameOf.get(id)
    if (!name || COPY.test(name) || !v.slice(0, 14).some(Boolean)) continue
    const kind = slots.get(name) ?? WORDS.find(([re]) => re.test(name))?.[1]
    if (!kind) continue
    // Magic damage is stored in tenths of a percent.
    const s = Object.fromEntries(STATS.map((k, i) => [k, k === 'magic_damage' ? v[i]! / 10 : v[i]!]).filter(([, n]) => n)) as Record<string, number>, need = needs[id] ?? {}, key = `${kind} ${kind === 'ammo' ? name : ''} ${v.slice(0, 15).join()} ${JSON.stringify(need)}`, old = best.get(key)
    // Trimmed and recoloured copies have the same numbers. Keep the plainest name.
    if (old && (old.name.length < name.length || (old.name.length === name.length && old.name <= name))) continue
    best.set(key, { id: slugify(name), kind, name, sourceUrl: url, tags: Object.entries(need).map(([k, n]) => `${k[0]!.toUpperCase()}${k.slice(1)} ${n}`), stats: s, effects: [], data: { ...(Object.keys(need).length && { need }), ...(kind === 'weapon' && BOTH.test(name) && { both: true }) } })
  }
  return { game: 'old-school-runescape', version: `Game cache of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds([...best.values()].sort((a, b) => a.name.localeCompare(b.name))),
    sources: [
      { id: 'ospulse', name: 'OSPulse equipment data', url, type: 'public_dataset', licence: 'BSD-2-Clause (code and files); game data © Jagex', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Bonuses and level requirements read from the game cache. Only these two files are used: the monster, slot and weapon type files come from a wiki with a non-commercial licence.' },
      { id: 'runelite', name: 'RuneLite item names', url: NAMES, type: 'public_dataset', licence: 'BSD-2-Clause', reliability: 'high', verifiedAt: today(), notes: 'Names written next to the item numbers.' },
    ] }
}

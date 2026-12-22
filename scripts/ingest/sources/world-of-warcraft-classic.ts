import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson, getText } from '../http'
import { clean, commit, nums, raw, round, slugify, today, uniqueIds } from '../util'

const REPO = 'wowsims/classic', url = `https://github.com/${REPO}`
/** Our name for each position of the `stats` list, in the order of `enum Stat` in proto/common.proto. */
const STATS = ['strength', 'agility', 'stamina', 'intellect', 'spirit', 'spell_power', 'arcane_power', 'fire_power', 'frost_power', 'holy_power', 'nature_power', 'shadow_power', 'mp5', 'spell_hit', 'spell_crit', 'spell_haste', 'spell_penetration', 'attack_power', 'melee_hit', 'melee_crit', 'melee_haste', 'armor_penetration', 'expertise', 'mana', 'energy', 'rage', 'armor', 'ranged_attack_power', 'defense', 'block', 'block_value', 'dodge', 'parry', 'resilience', 'health', 'res_arcane', 'res_fire', 'res_frost', 'res_nature', 'res_shadow', 'bonus_armor', 'healing_power', 'spell_damage', 'feral_attack_power']
const SLOT = ['', 'head', 'neck', 'shoulder', 'back', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet', 'finger', 'trinket', 'weapon', 'ranged'], ARMOR = ['', 'Cloth', 'Leather', 'Mail', 'Plate'], WEAPON = ['', 'Axe', 'Dagger', 'Fist weapon', 'Mace', 'Off-hand item', 'Polearm', 'Shield', 'Staff', 'Sword'], RANGED = ['', 'Bow', 'Crossbow', 'Gun', 'Idol', 'Libram', 'Thrown', 'Totem', 'Wand', 'Sigil'], QUALITY = ['Poor', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'], PROFESSION: Record<number, string> = { 1: 'Alchemy', 2: 'Blacksmithing', 3: 'Enchanting', 4: 'Engineering', 8: 'Leatherworking', 11: 'Tailoring' }
const CLASS = ['', 'Druid', 'Hunter', 'Mage', 'Paladin', 'Priest', 'Rogue', 'Shaman', 'Warlock', 'Warrior']
const SPECS: [string, string, string][] = [['balance_druid', 'Balance Druid', 'Druid'], ['feral_druid', 'Feral Druid', 'Druid'], ['feral_tank_druid', 'Feral Tank Druid', 'Druid'], ['restoration_druid', 'Restoration Druid', 'Druid'], ['hunter', 'Hunter', 'Hunter'], ['mage', 'Mage', 'Mage'], ['holy_paladin', 'Holy Paladin', 'Paladin'], ['protection_paladin', 'Protection Paladin', 'Paladin'], ['retribution_paladin', 'Retribution Paladin', 'Paladin'], ['healing_priest', 'Healing Priest', 'Priest'], ['shadow_priest', 'Shadow Priest', 'Priest'], ['rogue', 'Rogue', 'Rogue'], ['elemental_shaman', 'Elemental Shaman', 'Shaman'], ['enhancement_shaman', 'Enhancement Shaman', 'Shaman'], ['restoration_shaman', 'Restoration Shaman', 'Shaman'], ['warden_shaman', 'Warden Shaman (tank)', 'Shaman'], ['warlock', 'Warlock', 'Warlock'], ['tank_warrior', 'Protection Warrior', 'Warrior'], ['warrior', 'Warrior', 'Warrior']]
interface Source { drop?: { npcId?: number; zoneId?: number; otherName?: string }; quest?: { name: string }; crafted?: { profession: number }; rep?: { repFactionId: number; repLevel: number } }
interface Item { id: number; name: string; type: number; armorType?: number; weaponType?: number; handType?: number; rangedWeaponType?: number; stats: number[]; weaponDamageMin?: number; weaponDamageMax?: number; weaponSpeed?: number; ilvl: number; phase: number; quality: number; unique?: boolean; classAllowlist?: number[]; factionRestriction?: number; requiredProfession?: number; setName?: string; sources?: Source[] }
interface Enchant { effectId: number; name: string; type: number; extraTypes?: number[]; enchantType?: number; stats: number[]; quality: number; phase?: number; classAllowlist?: number[] }
interface Db { items: Item[]; enchants: Enchant[]; npcs: { id: number; name: string }[]; zones: { id: number; name: string }[]; factions: { id: number; name: string }[] }
/** Rewards of a player-versus-player rank are for the faction that has the rank. The database does not mark them. */
const rank = (name: string) => (/^(Grand Marshal|Field Marshal|Marshal|Lieutenant Commander|Knight-\w+)'s /.test(name) ? 'alliance' : /^(High Warlord|Warlord|General|Champion|Legionnaire|Blood Guard|Stone Guard)'s /.test(name) ? 'horde' : undefined)
const stats = (list: number[]) => Object.fromEntries(list.map((v, i) => [STATS[i]!, v]))
const list = (block: string, key: string) => block.split(new RegExp(`${key}\\.`)).slice(1).map((s) => /^\w+/.exec(s)![0].replace(key, ''))

export async function worldOfWarcraftClassic(): Promise<GameDataset> {
  const text = (p: string) => getText(raw(REPO, 'master', p))
  const [db, rules, head, ...sims] = await Promise.all([getJson<Db>(raw(REPO, 'master', 'assets/database/db.json')), text('ui/core/proto_utils/utils.ts'), commit(REPO, 'HEAD'), ...SPECS.map(([f]) => text(`ui/${f}/sim.ts`))])
  // The rules are a TypeScript file. We only read the names in its three tables.
  const table = (name: string) => Object.fromEntries(rules.split(`export const ${name}`)[1]!.split('\n};')[0]!.split(/\[Class\.Class(?=\w+\])/).slice(1).map((s) => [/^\w+/.exec(s)![0], s.replace(/^\w+\]:/, '')]))
  const armor = table('classToMaxArmorType'), weapons = table('classToEligibleWeaponTypes'), ranged = table('classToEligibleRangedWeaponTypes'), dual = list(/dualWieldClasses[^=]*= \[([^\]]*)\]/.exec(rules)![1]!, 'Class')
  const ENUM = { armor: ['Unknown', 'Cloth', 'Leather', 'Mail', 'Plate'], weapon: ['Unknown', 'Axe', 'Dagger', 'Fist', 'Mace', 'OffHand', 'Polearm', 'Shield', 'Staff', 'Sword'], ranged: ['Unknown', 'Bow', 'Crossbow', 'Gun', 'Idol', 'Libram', 'Thrown', 'Totem', 'Wand', 'Sigil'] }
  const items: GameItem[] = [], base = { sourceUrl: url, tags: [] as string[] }
  SPECS.forEach(([, name, cls], i) => {
    const block = sims[i]!.split('epWeights: Stats.fromMap(')[1]!.split('// Default consumes')[0]!, weights: Record<string, number> = {}
    for (const [, key, value] of block.matchAll(/^\s*\[(?:Pseudo)?Stat\.(?:Pseudo)?Stat(\w+)\]:\s*(-?[\d.]+)/gm)) {
      const id = key!.replace('MP5', 'Mp5').replace(/([a-z\d])([A-Z])/g, '$1_$2').toLowerCase()
      // Resistance weights are for single bosses, and speed is not a number printed on items.
      if (Number(value) && !/resistance|speed_multiplier/.test(id)) weights[id] = Number(value)
    }
    items.push({ ...base, id: `spec-${slugify(name.replace(' (tank)', ''))}`, kind: 'spec', name, type: cls, effects: [], stats: {}, data: { cls: CLASS.indexOf(cls), weights, armor: ENUM.armor.indexOf(list(armor[cls]!, 'ArmorType')[0]!), dual: dual.includes(cls), ranged: list(ranged[cls]!, 'RangedWeaponType').map((r) => ENUM.ranged.indexOf(r)),
      weapons: Object.fromEntries(weapons[cls]!.split('{').slice(1).map((w) => [ENUM.weapon.indexOf(list(w, 'WeaponType')[0]!), w.includes('canUseTwoHand: true') ? 2 : 1])) } })
  })
  const npc = new Map(db.npcs.map((x) => [x.id, x.name])), zone = new Map(db.zones.map((x) => [x.id, x.name])), faction = new Map(db.factions.map((x) => [x.id, x.name]))
  const from = (s: Source) => (s.drop ? [npc.get(s.drop.npcId!) ?? s.drop.otherName, zone.get(s.drop.zoneId!)].filter(Boolean).join(', ').replace(/^(.+)$/, 'Drop: $1') : s.quest ? `Quest: ${s.quest.name}` : s.crafted ? `Crafted: ${PROFESSION[s.crafted.profession] ?? 'profession'}` : s.rep ? `Reputation: ${faction.get(s.rep.repFactionId) ?? 'faction'}` : '')
  for (const i of db.items.filter((x) => x.quality >= 3 && SLOT[x.type])) {
    const dps = i.weaponSpeed ? round((i.weaponDamageMin! + i.weaponDamageMax!) / 2 / i.weaponSpeed, 4) : 0
    items.push({ ...base, id: slugify(`${i.name}-${i.id}`), kind: SLOT[i.type]!, name: clean(i.name, 80), type: i.weaponType ? `${i.handType === 4 ? 'Two-hand ' : ''}${WEAPON[i.weaponType]}` : i.rangedWeaponType ? RANGED[i.rangedWeaponType] : i.armorType ? ARMOR[i.armorType] : undefined, rarity: QUALITY[i.quality],
      effects: [...new Set((i.sources ?? []).map(from).filter(Boolean))].slice(0, 5).map((s) => clean(s, 160)), stats: nums({ ...stats(i.stats), dps }),
      data: { phase: i.phase, ilvl: i.ilvl, ...(i.armorType && { armor: i.armorType }), ...(i.weaponType && { weapon: i.weaponType, hand: i.handType }), ...(i.rangedWeaponType && { ranged: i.rangedWeaponType }), ...(i.classAllowlist && { cls: i.classAllowlist }), ...((i.factionRestriction || rank(i.name)) && { faction: i.factionRestriction ? (i.factionRestriction === 1 ? 'alliance' : 'horde') : rank(i.name) }), ...(i.unique && { unique: i.name }), ...(i.setName && { set: slugify(i.setName) }) } })
  }
  for (const e of db.enchants) items.push({ ...base, id: slugify(`enchant-${e.name}-${e.effectId}`), kind: 'enchant', name: clean(e.name, 80), rarity: QUALITY[e.quality], effects: [], stats: nums(stats(e.stats)), data: { phase: e.phase ?? 1, slots: [e.type, ...(e.extraTypes ?? [])].map((t) => SLOT[t]), form: e.enchantType ?? 0, ...(e.classAllowlist && { cls: e.classAllowlist }) } })
  return { game: 'world-of-warcraft-classic', version: `Database of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'wowsims-classic', name: 'WoWSims Classic', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Blizzard Entertainment', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Items of rare quality or better, enchants, equipment rules of each class, and the default stat weights of each simulator.' }] }
}

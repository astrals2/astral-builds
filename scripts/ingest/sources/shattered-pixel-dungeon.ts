import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, slugify, today } from '../util'

const TAG = 'v4.0.4'
const REPO = `https://github.com/00-Evan/shattered-pixel-dungeon/tree/${TAG}`
const RAW = `https://raw.githubusercontent.com/00-Evan/shattered-pixel-dungeon/${TAG}/core/src/main`
const JAVA = `${RAW}/java/com/shatteredpixel/shatteredpixeldungeon/items`
const WEAPONS = ['AssassinsBlade', 'BattleAxe', 'Crossbow', 'Cudgel', 'Dagger', 'Dirk', 'Flail', 'Gauntlet', 'Glaive', 'Gloves', 'Greataxe', 'Greatshield', 'Greatsword', 'HandAxe', 'Katana', 'Longsword', 'Mace', 'MagesStaff', 'Quarterstaff', 'Rapier', 'RoundShield', 'RunicBlade', 'Sai', 'Scimitar', 'Shortsword', 'Sickle', 'Spear', 'Sword', 'WarHammer', 'WarScythe', 'Whip', 'WornShortsword']
const ARMOURS = ['ClothArmor', 'LeatherArmor', 'MailArmor', 'ScaleArmor', 'PlateArmor']

/** The level 0 part of `min(int lvl)` or `max(int lvl)`, or null when the class does not override it. */
function base(java: string, method: 'min' | 'max', tier: number): number | null {
  const body = new RegExp(`public int ${method}\\(int lvl\\)\\s*\\{\\s*return([^;]*);`).exec(java.replace(/\/\/.*$/gm, ''))
  if (!body) return null
  // Everything from the first term that grows with the level is dropped.
  const text = body[1]!.replace(/\s|f(?=\*)/g, '').split(/\+(?=lvl|Math\.round\(lvl)/)[0]!
  let m
  if ((m = /^Math\.round\(([\d.]+)\*\(tier(?:\+(\d+))?\)\)$/.exec(text))) return Math.round(Number(m[1]) * (tier + Number(m[2] ?? 0)))
  if ((m = /^(\d+)\*\(tier(?:\+(\d+))?\)$/.exec(text))) return Number(m[1]) * (tier + Number(m[2] ?? 0))
  if ((m = /^tier(?:\+(\d+))?$/.exec(text))) return tier + Number(m[1] ?? 0)
  if (/^\d+$/.test(text)) return Number(text)
  throw new Error(`Shattered Pixel Dungeon: cannot read "${text}" as ${method} damage`)
}

/** `parent` is MeleeWeapon.java, which holds the values a weapon does not override. */
export function spdWeapon(java: string, parent: string): Record<string, number> {
  const field = (name: string) => { const m = new RegExp(`^\\s*${name}\\s*=\\s*([\\d.]+)f?;`, 'm').exec(java); return m ? Number(m[1]) : null }
  const tier = field('tier')
  if (tier === null) throw new Error('Shattered Pixel Dungeon: weapon without a tier')
  const min = base(java, 'min', tier) ?? base(parent, 'min', tier)!, max = base(java, 'max', tier) ?? base(parent, 'max', tier)!
  const delay = field('DLY') ?? 1
  return { tier, damage_min: min, damage_max: max, damage_turn: (min + max) / 2 / delay, accuracy: field('ACC') ?? 1, delay, reach: field('RCH') ?? 1 }
}

export async function shatteredPixelDungeon(): Promise<GameDataset> {
  const names = await getText(`${RAW}/assets/messages/items/items.properties`)
  const parent = await getText(`${JAVA}/weapon/melee/MeleeWeapon.java`), armour = await getText(`${JAVA}/armor/Armor.java`)
  const perTier = /int max = tier \* \((\d+) \+ lvl\)/.exec(armour)
  if (!perTier) throw new Error('Shattered Pixel Dungeon: the armour formula changed')
  const items: GameItem[] = []
  const add = (path: string, cls: string, kind: string, stats: Record<string, number>) => {
    const name = new RegExp(`^items\\.${path}\\.${cls.toLowerCase()}\\.name=(.+)$`, 'm').exec(names)?.[1]?.trim()
    if (!name) throw new Error(`Shattered Pixel Dungeon: ${cls} has no name`)
    const title = clean(name[0]!.toUpperCase() + name.slice(1), 80)
    items.push({ id: slugify(title), kind, name: title, type: `Tier ${stats.tier}`, stats, effects: [], tags: [], sourceUrl: REPO })
  }
  for (const cls of WEAPONS) add('weapon.melee', cls, 'weapon', spdWeapon(await getText(`${JAVA}/weapon/melee/${cls}.java`), parent))
  for (const cls of ARMOURS) {
    const tier = /super\(\s*(\d)\s*\)/.exec(await getText(`${JAVA}/armor/${cls}.java`))
    if (!tier) throw new Error(`Shattered Pixel Dungeon: ${cls} has no tier`)
    add('armor', cls, 'armor', { tier: Number(tier[1]), block_max: Number(tier[1]) * Number(perTier[1]) })
  }
  return { game: 'shattered-pixel-dungeon', version: TAG.slice(1), generatedAt: new Date().toISOString(), aux: {}, items,
    sources: [{ id: 'spd-source', name: `Shattered Pixel Dungeon ${TAG} source code`, url: REPO, type: 'public_dataset', licence: 'GPL-3.0-or-later', reliability: 'high', verifiedAt: today(), notes: 'Official source code. Level 0 numbers of melee weapons and armour.' }] }
}

import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, parseCsv, raw, round, slugify, today, uniqueIds } from '../util'

const REPO = 'Faust404/Torchlight-2-Database', url = `https://github.com/${REPO}`
const CLASSES = ['Berserker', 'Embermage', 'Engineer', 'Outlander']
const KIND: Record<string, string> = { Sword: 'weapon', Greatsword: 'weapon', Axe: 'weapon', Greataxe: 'weapon', Mace: 'weapon', Greathammer: 'weapon', Wand: 'weapon', Staff: 'weapon', Claw: 'weapon', Pistol: 'weapon', Bow: 'weapon', Crossbows: 'weapon', Shotgonne: 'weapon', Cannon: 'weapon', Polearm: 'weapon', Shield: 'shield', Helmet: 'helmet', 'Chest Armor': 'chest', 'Shoulder Armor': 'shoulders', Gloves: 'gloves', Belt: 'belt', Leggings: 'legs', Boots: 'boots', Necklace: 'necklace', Ring: 'ring' }
const TWO_HANDED = ['Greatsword', 'Greataxe', 'Greathammer', 'Staff', 'Polearm', 'Bow', 'Crossbows', 'Shotgonne', 'Cannon']
const ELEMENTS = ['PHYSICAL', 'ICE', 'FIRE', 'ELECTRIC', 'POISON']
/** Effect texts that add a plain number. Any other line is shown and never counted. */
const EFFECT: [RegExp, string][] = [
  [/^\+(\d+) Health$/, 'health'], [/^\+(\d+) Mana$/, 'mana'], [/^\+(\d+) Strength Attribute bonus$/, 'strength'], [/^\+(\d+) Dexterity Attribute bonus$/, 'dexterity'], [/^\+(\d+) Focus Attribute bonus$/, 'focus'], [/^\+(\d+) Vitality Attribute bonus$/, 'vitality'],
  [/^\+(\d+) to Physical Armor$/, 'armor'], [/^\+(\d+) (?:Ice|Fire|Electric|Poison) Armor$/, 'armor'], [/^\+(\d+)% to All Damage$/, 'damage_pct'], [/^\+(\d+)% Attack Speed$/, 'attack_speed'], [/^\+(\d+)% Critical Hit Chance$/, 'crit_chance'], [/^(\d+)% bonus to Critical Damage$/, 'crit_damage'],
  [/^(\d+)% increase in magic-finding Luck$/, 'magic_find'], [/^(\d+)% increase in the amount of gold found$/, 'gold_find'], [/^\+(\d+)% Cast Speed$/, 'cast_speed'], [/^(\d+)% faster movement speed$/, 'movement'], [/^\+(\d+)% Melee Weapon Damage bonus$/, 'melee_pct'], [/^\+(\d+)% Ranged Weapon Damage bonus$/, 'ranged_pct'],
]
function read(text: string): [string, number] | null { for (const [r, id] of EFFECT) { const m = r.exec(text); if (m) return [id, Number(m[1])] } return null }

export async function torchlight2(): Promise<GameDataset> {
  const [items, effects, sets, head] = await Promise.all([...['items', 'effects', 'sets'].map((f) => getText(raw(REPO, 'HEAD', `data/csv/${f}.csv`)).then((t) => parseCsv(t.replace(/^\ufeff/, '')))), commit(REPO, 'HEAD')] as const) as [Record<string, string>[], Record<string, string>[], Record<string, string>[], Awaited<ReturnType<typeof commit>>]
  const lines = Map.groupBy(effects, (e) => e.item!.replace(/slots$/, ''))
  const setData: Record<string, { name: string; bonuses: Record<string, Record<string, number>> }> = {}
  for (const s of sets) {
    const id = slugify(s.iTRANSLATION!), set = (setData[id] ??= { name: clean(s.iTRANSLATION, 80), bonuses: {} }), found = read(s.texteffect!.trim())
    if (found) { const bonus = (set.bonuses[s.countset!] ??= {}); bonus[found[0]] = (bonus[found[0]] ?? 0) + found[1] }
  }
  const out: GameItem[] = CLASSES.map((name) => ({ id: slugify(name), kind: 'character', name, stats: {}, effects: [], tags: [], sourceUrl: url }))
  for (const r of items) {
    const [, rarity = '', type = ''] = /^\s*(Rare|Unique|Legendary)?\s*(.*?)\s*$/.exec(r.UNITTYPE ?? '')!, kind = KIND[type], name = clean(r.DISPLAYNAME, 100)
    if (!kind || !name) continue
    const n = (k: string) => Number(r[k]) || 0, mean = (kindOf: string) => ELEMENTS.reduce((t, e) => t + (n(`MIN_${kindOf}_${e}`) + n(`MAX_${kindOf}_${e}`)) / 2, 0)
    const stats: Record<string, number> = {}, text: string[] = [], add = (k: string, v: number) => { if (v) stats[k] = round((stats[k] ?? 0) + v, 2) }
    add('armor', mean('ARM'))
    if (kind === 'weapon' && n('SPEED')) add('weapon_dps', mean('DMG') / n('SPEED'))
    add('block', n('BLOCK_CHANCE'))
    for (const e of lines.get(r.ConsolNAME!) ?? []) {
      const line = clean(e.texteffect, 200)
      if (!line || line === 'BLANK_NO_EFFECTS' || /^-{3,}$/.test(line)) continue
      text.push(line)
      const found = read(line)
      if (found) add(found[0], found[1])
    }
    if (!Object.keys(stats).length) continue
    const set = r.SETS ? slugify(r.SETS) : undefined, only = CLASSES.find((c) => c === r.REQ_CLASS?.trim())
    out.push({ id: slugify(name), kind, name, type, tags: rarity ? [rarity] : [], stats, effects: text.slice(0, 60), sourceUrl: url, data: { level: n('LEVEL_REQUIRED'), ...(only && { classes: [slugify(only)] }), ...(set && setData[set] && { set }), ...(TWO_HANDED.includes(type) && { twoHanded: true }) } })
  }
  return { game: 'torchlight-ii', version: `Torchlight II game files, read ${head.date}`, generatedAt: new Date().toISOString(), aux: { sets: setData }, items: uniqueIds(out),
    sources: [{ id: 'tl2db', name: 'Torchlight-2-Database by Faust404', url, type: 'public_dataset', licence: 'GPL-3.0 (repository). Values are read from the game files; Torchlight II © Runic Games', reliability: 'medium', publishedAt: head.date, verifiedAt: today(), notes: 'Item, effect and set tables. Only effect lines with a plain number are counted.' }] }
}

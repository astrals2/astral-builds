import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson, getText } from '../http'
import { commit, raw, slugify, today } from '../util'

const REPO = 'swarfarm/swarfarm', url = `https://github.com/${REPO}`, RUNES = 'Xzandro/sw-exporter', runeUrl = `https://github.com/${RUNES}`
interface Monster { name: string; element: string; archetype: string; base_stars: number; natural_stars: number; obtainable: boolean; is_awakened: boolean; awaken_level: number; max_lvl_hp: number | null; max_lvl_attack: number; max_lvl_defense: number; speed: number; crit_rate: number; crit_damage: number; resistance: number; accuracy: number; transforms_to: number | null }
/** Effect numbers of the rune table. */
const STAT: Record<number, [string, string]> = { 1: ['hp', 'HP'], 2: ['hp_pct', 'HP%'], 3: ['atk', 'ATK'], 4: ['atk_pct', 'ATK%'], 5: ['def', 'DEF'], 6: ['def_pct', 'DEF%'], 8: ['spd', 'SPD'], 9: ['crit_rate', 'CRI Rate'], 10: ['crit_dmg', 'CRI Dmg'], 11: ['resistance', 'Resistance'], 12: ['accuracy', 'Accuracy'] }
const SLOTS: Record<string, number[]> = { 'rune-2': [1, 2, 3, 4, 5, 6, 8], 'rune-4': [1, 2, 3, 4, 5, 6, 9, 10], 'rune-6': [1, 2, 3, 4, 5, 6, 11, 12] }
/** The set bonuses that are plain stats, as the game's rune screen states them. The rune table of the source has only the names. */
const SETS: Record<string, [number, Record<string, number>]> = { Energy: [2, { hp_pct: 15 }], Guard: [2, { def_pct: 15 }], Blade: [2, { crit_rate: 12 }], Focus: [2, { accuracy: 20 }], Endure: [2, { resistance: 20 }], Swift: [4, { spd_pct: 25 }], Rage: [4, { crit_dmg: 40 }], Fatal: [4, { atk_pct: 35 }], Despair: [4, {}], Vampire: [4, {}], Violent: [4, {}] }

export async function summonersWar(): Promise<GameDataset> {
  const [bestiary, mapping, head] = await Promise.all([getJson<{ model: string; pk: number; fields: Monster }[]>(raw(REPO, 'master', 'bestiary/fixtures/bestiary_data.json')), getText(raw(RUNES, 'master', 'app/mapping.js')), commit(REPO, 'HEAD')])
  const out: GameItem[] = [], cap = (s: string) => s[0]!.toUpperCase() + s.slice(1), seen = new Set<string>()
  for (const { model, fields: m } of bestiary) {
    if (model !== 'bestiary.monster' || !m.is_awakened || !m.obtainable || !m.max_lvl_hp || m.archetype === 'material') continue
    const name = m.awaken_level > 1 ? `${m.name} (second awakening)` : seen.has(m.name) ? `${m.name} (${m.element})` : m.name
    if (seen.has(name)) continue
    seen.add(name)
    out.push({ id: slugify(name), kind: 'monster', name, type: cap(m.archetype), rarity: String(m.natural_stars), effects: [], tags: [cap(m.element)], sourceUrl: url, stats: { base_hp: m.max_lvl_hp, base_atk: m.max_lvl_attack, base_def: m.max_lvl_defense, base_spd: m.speed, crit_rate: m.crit_rate, crit_dmg: m.crit_damage, resistance: m.resistance, accuracy: m.accuracy } })
  }
  const rune = mapping.slice(mapping.indexOf('  rune: {'), mapping.indexOf('  grindstone: {')), part = (name: string, next: string) => rune.slice(rune.indexOf(`    ${name}: {`), next ? rune.indexOf(`    ${next}: {`) : undefined)
  const best = (block: string) => Object.fromEntries([...block.matchAll(/^ {6}(\d+): \{[\s\S]*?6: (\d+),/gm)].map((x) => [Number(x[1]), Number(x[2])]))
  const main = best(part('mainstat', 'substat')), sub = best(part('substat', ''))
  for (const [slot, ids] of Object.entries(SLOTS)) for (const n of ids) out.push({ id: `${slot}-${STAT[n]![0].replace(/_/g, '-')}`, kind: { 'rune-2': 'rune-two', 'rune-4': 'rune-four', 'rune-6': 'rune-six' }[slot]!, name: STAT[n]![1], effects: [], tags: [], sourceUrl: runeUrl, stats: { [STAT[n]![0]]: main[n]! } })
  for (const [, name] of part('sets', 'class').matchAll(/\d+: '(\w+)'/g)) {
    if (name === 'Immemorial') continue
    const [pieces, stats] = SETS[name!] ?? [2, {}]
    out.push({ id: slugify(name!), kind: pieces === 4 ? 'big-set' : 'small-set', name: name!, type: `${pieces} runes`, effects: Object.keys(stats).length ? [] : ['This set does something other than raise a stat. The source has only its name.'], tags: [], sourceUrl: runeUrl, stats })
  }
  return { game: 'summoners-war-sky-arena', version: `Bestiary of ${head.date}`, generatedAt: new Date().toISOString(), items: out,
    // A substat rolls up to five times, so the highest single roll is a fifth of the highest total.
    aux: { max_roll: Object.fromEntries(Object.entries(sub).map(([n, v]) => [STAT[Number(n)]![0], v / 5])) },
    sources: [
      { id: 'swarfarm', name: 'SWARFARM bestiary', url, type: 'public_dataset', licence: 'Apache-2.0 (code and files); game data © Com2uS', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Awakened monsters at 6 stars, level 40.' },
      { id: 'sw-exporter', name: 'Summoners War Exporter', url: runeUrl, type: 'public_dataset', licence: 'Apache-2.0', reliability: 'high', verifiedAt: today(), notes: 'Rune sets and highest main stat and substat values.' }] }
}

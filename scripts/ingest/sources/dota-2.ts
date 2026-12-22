import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, raw, slugify, today } from '../util'

const REPO = 'odota/dotaconstants', url = `https://github.com/${REPO}`
/** The source names the same stat in several ways. */
const STATS: Record<string, string> = {
  bonus_strength: 'str', bonus_str: 'str', strength: 'str', bonus_agility: 'agi', agility: 'agi', bonus_intellect: 'int', bonus_all_stats: 'all_stats', bonus_stats: 'all_stats', bonus_stat: 'primary',
  bonus_damage: 'damage', damage: 'damage', bonus_armor: 'armor', armor: 'armor', bonus_attack_speed: 'attack_speed', bonus_health: 'health', bonus_hp: 'health', bonus_mana: 'mana',
  bonus_health_regen: 'health_regen', hp_regen: 'health_regen', health_regen: 'health_regen', bonus_regen: 'health_regen', bonus_mana_regen: 'mana_regen', mana_regen: 'mana_regen',
  bonus_movement_speed: 'speed', bonus_movement: 'speed', movement_speed: 'speed', bonus_movement_speed_ranged: 'speed_ranged', bonus_movement_speed_melee: 'speed_melee', movement_speed_percent_bonus: 'speed_pct',
  bonus_magical_armor: 'magic_resist', bonus_spell_resist: 'magic_resist', magic_resistance: 'magic_resist', bonus_evasion: 'evasion', evasion: 'evasion', spell_amp: 'spell_amp', bonus_spell_amp: 'spell_amp', status_resistance: 'status_resist', lifesteal_percent: 'lifesteal',
}
const HERO = ['base_health', 'base_health_regen', 'base_mana', 'base_mana_regen', 'base_armor', 'base_mr', 'base_attack_min', 'base_attack_max', 'base_str', 'base_agi', 'base_int', 'str_gain', 'agi_gain', 'int_gain', 'attack_range', 'move_speed']
interface Item { id: number; dname?: string; cost: number | null; qual?: string; components: string[] | null; lore?: string; abilities?: { title: string; description: string }[]; attrib?: { key: string; value: string; display?: string }[] }
type Hero = Record<string, number> & { localized_name: string; primary_attr: string; attack_type: string; roles: string[]; attack_rate: number; base_attack_time: number }

export async function dota2(): Promise<GameDataset> {
  const at = (f: string) => raw(REPO, 'master', `build/${f}.json`)
  const [items, heroes, notes, patches, head] = await Promise.all([getJson<Record<string, Item>>(at('items')), getJson<Record<string, Hero>>(at('heroes')), getJson<Record<string, { items?: Record<string, string[]> }>>(at('patchnotes')), getJson<{ name: string }[]>(at('patch')), commit(REPO, 'master')])
  // The item list keeps everything that ever existed. The patch notes say what left the game.
  const gone = new Map<string, boolean>()
  for (const p of Object.values(notes)) for (const [k, n] of Object.entries(p.items ?? {})) {
    if (n.some((t) => /^(Item )?removed (from the game|item)$|^Item Cycled Out/i.test(t))) gone.set(k, true)
    else if (n.some((t) => /^New Item|Cycled (Back )?In|returned/i.test(t))) gone.set(k, false)
  }
  const out: GameItem[] = []
  for (const h of Object.values(heroes)) out.push({ id: slugify(h.localized_name), kind: 'hero', name: h.localized_name, type: ({ str: 'Strength', agi: 'Agility', int: 'Intelligence', all: 'Universal' } as Record<string, string>)[h.primary_attr], effects: [], tags: [h.attack_type, ...h.roles], sourceUrl: url,
    stats: { ...Object.fromEntries(HERO.map((k) => [k, h[k] ?? 0])), attack_speed: h.base_attack_time, attack_time: h.attack_rate }, data: { primary: h.primary_attr, attack: h.attack_type } })
  for (const [key, i] of Object.entries(items)) {
    const boots = /boots|greaves|treads/i.test(i.dname ?? '') && key !== 'boots'
    if (!i.dname || !i.cost || !i.components?.length || gone.get(key.replace(/_\d$/, '')) || /^recipe|^trident$|^diffusal_blade_2$|_roshan$|^dagon(_[2-4])?$/.test(key) || (i.cost < 2000 && !boots)) continue
    const stats: Record<string, number> = { gold: i.cost }
    for (const a of i.attrib ?? []) {
      const value = Number(String(a.value).split('/').at(-1)), stat = a.display ? STATS[a.key] : /^crit_(chance|multiplier)$/.test(a.key) ? a.key : undefined
      if (stat && Number.isFinite(value)) stats[stat] = (stats[stat] ?? 0) + value
    }
    out.push({ id: slugify(i.dname), kind: 'item', name: i.dname, type: boots ? 'Boots' : undefined, effects: (i.abilities ?? []).map((a) => clean(`${a.title}: ${a.description}`)), tags: [], sourceUrl: url, stats, data: { unique: [key, ...(boots ? ['boots'] : [])] } })
  }
  return { game: 'dota-2', version: `Patch ${patches.at(-1)!.name} (${head.label})`, generatedAt: new Date().toISOString(), aux: {}, items: out,
    sources: [{ id: 'dotaconstants', name: 'OpenDota dotaconstants', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Valve', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Built from the game files. Items the patch notes list as removed or cycled out are left out.' }] }
}

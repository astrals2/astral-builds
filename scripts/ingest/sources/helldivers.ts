import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, nums, slugify, today } from '../util'

/* eslint-disable @typescript-eslint/no-explicit-any -- upstream payloads are untyped; output is validated by datasetSchema */
type Any = any
export async function helldivers2(): Promise<GameDataset> {
  const base = 'https://raw.githubusercontent.com/helldivers-2/json/master/items'
  const [primary, secondary, grenades, armor, passives, slots, boosters, traits, types, modes] = await Promise.all(
    ['weapons/primary', 'weapons/secondary', 'weapons/grenades', 'armor/armor', 'armor/passive', 'armor/slot', 'boosters', 'weapons/traits', 'weapons/types', 'weapons/fire_modes'].map((p) => getJson<Any>(`${base}/${p}.json`)))
  const sourceUrl = 'https://github.com/helldivers-2/json'
  const items: GameItem[] = []
  const gun = (kind: string) => (w: Any) => items.push({
    id: slugify(w.name), kind, name: w.name, type: types[w.type] ?? 'Sidearm', description: clean(w.description, 300), sourceUrl,
    stats: nums({ damage: w.damage, capacity: w.capacity, recoil: w.recoil, fire_rate: w.fire_rate }), effects: [],
    tags: [...new Set([...(w.traits ?? []).map((t: number) => traits[t]), ...(w.fire_mode ?? []).map((m: number) => modes[m])].filter(Boolean))] as string[],
  })
  Object.values(primary).forEach(gun('primary')); Object.values(secondary).forEach(gun('secondary'))
  for (const x of Object.values(grenades) as Any[]) items.push({ id: slugify(x.name), kind: 'grenade', name: x.name, description: clean(x.description, 300), stats: nums({ damage: x.damage, penetration: x.penetration, outer_radius: x.outer_radius, fuse_time: x.fuse_time }), effects: [], tags: [], sourceUrl })
  for (const x of Object.values(boosters) as Any[]) items.push({ id: slugify(x.name), kind: 'booster', name: x.name, stats: {}, effects: [clean(x.description, 400)], tags: [], sourceUrl })
  for (const x of Object.values(armor) as Any[]) {
    const slot = String(slots[x.slot]).toLowerCase(), passive = passives[x.passive]
    if (slot !== 'body') continue // helmets and capes are cosmetic in this dataset
    items.push({ id: slugify(x.name), kind: 'armor', name: x.name, type: ['Light', 'Medium', 'Heavy'][x.type] ?? undefined, description: clean(x.description, 300), stats: nums({ armor_rating: x.armor_rating, speed: x.speed, stamina_regen: x.stamina_regen }), effects: passive ? [clean(`${passive.name}: ${passive.description}`, 500)] : [], tags: passive ? [passive.name] : [], sourceUrl })
  }
  return {
    game: 'helldivers-2', version: 'Dataset of 2025-02-07', generatedAt: today(), items, aux: {},
    sources: [{ id: 'hd2-json', name: 'helldivers-2/json', url: sourceUrl, type: 'public_dataset', licence: 'MIT', reliability: 'low', publishedAt: '2025-02-07', verifiedAt: today(), notes: 'Weapon and armour files were last changed on 2025-02-07. Balance patches since then are not reflected. Stratagems are absent.' }],
  }
}

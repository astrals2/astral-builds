import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, slugify, today } from '../util'

/* eslint-disable @typescript-eslint/no-explicit-any -- upstream payloads are untyped; output is validated by datasetSchema */
type Any = any
const CLASS = ['Titan', 'Hunter', 'Warlock']
const BUCKET: Record<number, string> = { 1498876634: 'kinetic', 2465295065: 'energy', 953998645: 'power', 3448274439: 'helmet', 3551918588: 'gauntlets', 14239492: 'chest', 20886954: 'legs', 1585787867: 'class-item' }
const DAMAGE: Record<number, string> = { 1: 'Kinetic', 2: 'Arc', 3: 'Solar', 4: 'Void', 6: 'Stasis', 7: 'Strand' }
const AMMO = ['', 'Primary', 'Special', 'Heavy']
const ABILITY: Record<string, string> = { class_abilities: 'class-ability', movement: 'movement', melee: 'melee', grenades: 'grenade' }
const root = 'https://www.bungie.net'

export async function destiny2(): Promise<GameDataset> {
  const manifest = (await getJson<Any>(`${root}/Platform/Destiny2/Manifest/`)).Response
  const paths = manifest.jsonWorldComponentContentPaths.en
  const [defs, stats, perks] = await Promise.all(['DestinyInventoryItemDefinition', 'DestinyStatDefinition', 'DestinySandboxPerkDefinition'].map((k) => getJson<Any>(root + paths[k], 30 * 86_400_000)))
  const statName = (h: number) => stats[h]?.displayProperties?.name as string | undefined
  const perkText = (list: Any[]) => [...new Set((list ?? []).map((p) => perks[p.perkHash]?.displayProperties).filter((p) => p?.description).map((p) => clean(`${p.name}: ${p.description}`, 700)))]
  const items = new Map<string, GameItem>()
  const put = (i: GameItem) => items.set(`${i.kind}|${i.name}`, i) // reissues share a name; the last definition wins
  for (const d of Object.values(defs) as Any[]) {
    const name = d.displayProperties?.name as string
    if (!name || d.redacted) continue
    const [, owner, school, group] = /^(titan|hunter|warlock|shared)\.(prism|solar|arc|void|stasis|strand)\.(\w+)$/.exec(d.plug?.plugCategoryIdentifier ?? '') ?? []
    if (owner && ABILITY[group!]) {
      // One entry per ability, listing every class and subclass that can use it.
      const kind = ABILITY[group!]!, old = items.get(`${kind}|${name}`), element = school === 'prism' ? 'Prismatic' : school![0]!.toUpperCase() + school!.slice(1)
      const uses = [...new Set([...((old?.data?.uses as string[] | undefined) ?? []), ...CLASS.filter((c) => owner === 'shared' || c.toLowerCase() === owner).map((c) => `${c} ${element}`)])].sort()
      put({ id: slugify(name), kind, name, stats: {}, effects: [clean(d.displayProperties.description, 700)].filter(Boolean), tags: [...new Set(uses.map((u) => u.split(' ')[1]!))], data: { hash: d.hash, uses } })
      continue
    }
    if (d.plug?.plugCategoryIdentifier === 'enhancements.v2_general') {
      const gives = (d.investmentStats ?? []).map((s: Any) => [statName(s.statTypeHash), s.value]).filter(([n]: Any) => n && !/Cost/.test(n))
      // Old copies of these mods are still listed, with a cost and no stat.
      if (gives.length === 1) put({ id: slugify(name), kind: 'stat-mod', name, stats: { [`stat_${slugify(gives[0][0])}`]: gives[0][1], energy: d.plug.energyCost?.energyCost ?? 0 }, effects: [], tags: [], data: { hash: d.hash } })
      continue
    }
    const type = String(d.itemTypeDisplayName ?? ''), slot = BUCKET[d.inventory?.bucketTypeHash], exotic = d.inventory?.tierType === 6
    if (exotic && slot && (d.itemType === 3 || d.itemType === 2)) {
      const intrinsic = (d.sockets?.socketEntries ?? []).map((s: Any) => defs[s.singleInitialItemHash]).find((p: Any) => p && (p.itemTypeDisplayName === 'Intrinsic' || /intrinsic/i.test(p.plug?.plugCategoryIdentifier ?? '')))
      const own = Object.fromEntries(Object.values(d.stats?.stats ?? {}).map((s: Any) => [statName(s.statHash), s.value]).filter(([n, v]) => n && v && n !== 'Power' && n !== 'Attack' && n !== 'Defense'))
      put({
        id: slugify(name), kind: slot, name, type, rarity: 'Exotic', description: clean(d.flavorText, 300),
        stats: d.itemType === 3 ? Object.fromEntries(Object.entries(own).map(([k, v]) => [slugify(k).replace(/-/g, '_'), v as number])) : {},
        effects: intrinsic?.displayProperties?.description ? [clean(`${intrinsic.displayProperties.name}: ${intrinsic.displayProperties.description}`, 900)] : perkText(d.perks),
        tags: [DAMAGE[d.defaultDamageType], AMMO[d.equippingBlock?.ammoType ?? 0], d.itemType === 2 && CLASS[d.classType]].filter(Boolean) as string[], data: { hash: d.hash, cls: d.itemType === 2 ? CLASS[d.classType] ?? null : null, exotic: true },
      })
      continue
    }
    const plug = String(d.plug?.plugCategoryIdentifier ?? ''), m = /^(Prismatic|Solar|Arc|Void|Stasis|Strand) (Aspect|Fragment|Super)\b/.exec(type)
    const isSuper = type === 'Super Ability' || m?.[2] === 'Super'
    if (!m && !isSuper) continue
    const kind = isSuper ? 'super' : m![2]!.toLowerCase(), cls = CLASS.find((c) => plug.includes(c.toLowerCase())) ?? null
    // Prismatic aspects keep their original type name; only the plug category gives them away.
    const element = (/prism/.test(plug) ? 'Prismatic' : m?.[1]) ?? ['Prism', 'Solar', 'Arc', 'Void', 'Stasis', 'Strand'].find((e) => plug.includes(e.toLowerCase()))?.replace('Prism', 'Prismatic')
    const bonus = Object.fromEntries((d.investmentStats ?? []).map((s: Any) => [statName(s.statTypeHash), s.value]).filter(([n, v]: Any) => n && v && !/Cost|Capacity/.test(n)).map(([n, v]: Any) => [`stat_${slugify(n)}`, v]))
    const text = perkText(d.perks)
    if (kind !== 'super' && !text.length && !d.displayProperties.description) continue
    const nameKey = element === 'Prismatic' && kind !== 'fragment' ? `${name} (Prismatic)` : name
    put({ id: slugify(nameKey), kind, name: nameKey, type: element, effects: text.length ? text : [clean(d.displayProperties.description, 700)].filter(Boolean),
      stats: { ...bonus, ...(kind === 'aspect' ? { fragment_slots: d.plug?.energyCapacity?.capacityValue ?? 0 } : {}) }, tags: [cls, element].filter(Boolean) as string[], data: { hash: d.hash, cls, element: element ?? null } })
  }
  return {
    game: 'destiny-2', version: `Manifest ${manifest.version}`, generatedAt: today(), items: [...items.values()], aux: {},
    sources: [{ id: 'bungie-manifest', name: 'Bungie.net Destiny 2 manifest', url: 'https://bungie-net.github.io/', type: 'official_api', licence: 'Bungie.net API terms of use', reliability: 'high', verifiedAt: today(), notes: 'Official definitions. Exotic gear, abilities, aspects, fragments and armour stat mods.' }],
  }
}

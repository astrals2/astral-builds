import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'ByteSquire/TitanQuestCalculator', url = `https://github.com/${REPO}`
type Range = { min?: number | number[]; max?: number | number[] }
type Value = number | number[] | (Range & { value?: number | number[] | Range; duration?: number | number[] | Range; chance?: number | number[] | Range })
interface Skill { name: string; description: string; parent?: string[]; pet?: { attributes: Record<string, Value> }; exclusiveSkill?: boolean; attributes: Record<string, Value | string> & { MaxLevel: number; UltimateLevel: number; requiredWeapons?: string } }
interface Mastery { name: string; masteryAttributes: Record<string, number | number[]>; skillTiers: Skill[][] }
interface File { masteryLevels: number[]; skillPointIncrement: number; maxLevel: number; mappedMasteries: string[]; classNames: (string | null)[][]; masteries: Mastery[] }

const TYPES: Record<string, string> = { physical: 'physical', pierce: 'pierce', piercing: 'pierce', fire: 'fire', burn: 'burn', cold: 'cold', frostburn: 'frostburn', lightning: 'lightning', 'electrical burn': 'electrical burn', poison: 'poison', vitality: 'vitality', bleeding: 'bleeding', elemental: 'elemental', total: 'total' }
const plain = (s: string) => s.replace(/\^[a-z]/g, '').replace(/\s+/g, ' ').trim()

/** Skills at their normal highest rank, without the extra ranks that items can give. */
export async function titanQuest(): Promise<GameDataset> {
  const [d, head] = await Promise.all([getJson<File>(raw(REPO, 'HEAD', 'mods/Vanilla/Vanilla.json')), commit(REPO, 'HEAD')])
  const base = { sourceUrl: url, tags: [] as string[] }, items: GameItem[] = [], at = (v: number | number[] | Range | undefined, rank: number, end: 'min' | 'max' = 'min'): number | undefined => (Array.isArray(v) ? v[Math.min(rank, v.length) - 1] : typeof v === 'object' ? at(v[end], rank) : v)
  for (const m of d.masteries) {
    const mastery = slugify(m.name), all = m.skillTiers.flat(), byName = new Map(all.map((s) => [s.name, s])), idOf = (name: string) => `${mastery}-${slugify(name)}`
    const gains = Object.fromEntries(Object.entries(m.masteryAttributes).flatMap(([k, v]) => { const id = /\} (Health|Energy|Strength|Dexterity|Intelligence)$/.exec(k); return id && Array.isArray(v) ? [[id[1]!.toLowerCase(), v]] : [] }))
    items.push({ ...base, id: mastery, kind: 'mastery', name: m.name, stats: Object.fromEntries(Object.entries(gains).map(([k, v]) => [k, v.at(-1)!])), effects: [], data: { gains, unique: mastery } })
    // A modifier belongs to the skill at the start of its chain.
    const root = (s: Skill): Skill => { const p = s.parent?.[0] && byName.get(s.parent[0]); return p ? root(p) : s }
    const attacks = new Set<string>()
    for (const [tier, list] of m.skillTiers.entries()) for (const s of list) {
      const rank = s.attributes.MaxLevel, effects: string[] = [clean(s.description, 400)], percent: Record<string, number> = {}, flat: Record<string, number> = {}, own: Record<string, number> = {}
      let chance = 1
      for (const [k, v] of Object.entries(s.attributes)) {
        if (['MaxLevel', 'UltimateLevel', 'requiredWeapons'].includes(k)) continue
        const o = typeof v === 'object' && !Array.isArray(v) ? v : null, low = typeof v === 'string' ? undefined : at(o ? o.value ?? o : (v as number | number[]), rank), high = o ? at(o.value ?? o, rank, 'max') ?? low : low, duration = at(o?.duration, rank), odds = at(o?.chance, rank), label = plain(k)
        if (low == null || high == null) { if (typeof v !== 'object') effects.push(clean(label.replace('${value}', String(v)), 200)); continue }
        effects.push(clean(label.replace('${value}', low === high ? String(low) : `${low}-${high}`).replace('${duration}', String(duration ?? '?')).replace('${chance}', String(odds ?? '?')), 200))
        const value = (low + high) / 2, rest = label.toLowerCase()
        if (/^\$\{value\}% chance (?:to be used|of activating)$/.test(rest)) chance = value / 100
        // A line with its own chance is shown, not counted.
        if (odds != null || rest.includes('${chance}')) continue
        const pct = /^\+\$\{value\}% ([a-z ]+?) damages?$/.exec(rest), add = /^\$\{value\} ([a-z ]+?) damage(?: over \$\{duration\} second\(s\))?$/.exec(rest)
        if (pct && TYPES[pct[1]!]) percent[TYPES[pct[1]!]!] = value
        else if (add && TYPES[add[1]!]) flat[TYPES[add[1]!]!] = (flat[TYPES[add[1]!]!] ?? 0) + value
        else if (/^\+\$\{value\}% (attack|casting|total|movement) speed$/.test(rest)) own[`${rest.split('% ')[1]!.split(' ')[0]}_speed`] = value
        else if (/^\+\$\{value\}%? health$/.test(rest)) own[rest.includes('%') ? 'health_percent' : 'health'] = value
        else if (/^\+\$\{value\}%? (offensive|defensive) ability$/.test(rest)) own[`${rest.includes('off') ? 'offensive' : 'defensive'}${rest.includes('%') ? '_percent' : ''}`] = value
        else if (rest === '${value}% damage absorption') own.absorption = value
        else if (rest === '${value}% chance to dodge attacks') own.dodge = value
        else if (/^\$\{value\}% (physical|pierce|elemental|fire|cold|lightning|poison|vitality damage|bleeding) resistance$/.test(rest)) own[`resist_${/% (\w+)/.exec(rest)![1]}`] = value
        else if (rest === '${value} second(s) recharge') own.recharge = value
        else if (rest === '${value} second duration') own.duration = value
        else if (rest === '${value} energy cost') own.energy = value
      }
      const r = root(s), active = (x: Skill) => Object.keys(x.attributes).some((k) => /^\$\{value\} Energy Cost$/.test(plain(k))), needs = s.attributes.requiredWeapons, hits = active(s) && !s.parent && !s.pet && !own.attack_speed && (Object.keys(flat).length > 0 || (!!needs && Object.values(percent).some((v) => v > 0)))
      if (hits) attacks.add(s.name)
      if (s.attributes.requiredWeapons) effects.push(`Requires: ${clean(s.attributes.requiredWeapons, 100)}`)
      const { recharge, duration, energy, ...rest } = own
      items.push({ ...base, id: idOf(s.name), kind: 'skill', name: clean(s.name, 60), type: m.name, tags: [hits ? 'Attack' : s.pet ? 'Companion' : s.parent ? 'Modifier' : active(s) ? 'Active' : 'Passive'], stats: { points: rank, tier: tier + 1, ...(recharge && { recharge }), ...(energy && { energy }), ...(duration && { duration }) }, effects,
        data: { mastery, ofAttack: (r === s ? hits : attacks.has(r.name)) || undefined, cost: rank, tier, ...(s.parent?.[0] && byName.has(s.parent[0]) && { parent: idOf(s.parent[0]) }), root: idOf(r.name), attack: hits || undefined, temporary: [s, r].some((x) => Object.keys(x.attributes).some((k) => /Second Duration$/.test(plain(k))) || (active(x) && !hits && !attacks.has(r.name))) || undefined, companion: !!r.pet || undefined, chance, percent, flat, own: rest, ...(recharge && { recharge }), ...(s.attributes.requiredWeapons && { needs: s.attributes.requiredWeapons.split(', ') }), unique: [idOf(s.name), ...(s.exclusiveSkill ? ['trance'] : [])] } })
    }
  }
  for (const [id, name, data] of [['sword-shield', 'Sword and shield', ['Sword', 'Shield']], ['axe-shield', 'Axe and shield', ['Axe', 'Shield']], ['mace-shield', 'Mace and shield', ['Mace', 'Shield']], ['spear-shield', 'Spear and shield', ['Spear', 'Shield']], ['thrown-shield', 'Thrown weapon and shield', ['Thrown Weapon', 'Shield']], ['two-swords', 'Two swords', ['Sword', 'Dual Wield Only']], ['two-axes', 'Two axes', ['Axe', 'Dual Wield Only']], ['two-maces', 'Two maces', ['Mace', 'Dual Wield Only']], ['two-thrown', 'Two thrown weapons', ['Thrown Weapon', 'Dual Wield Only']], ['bow', 'Bow', ['Bow']], ['staff', 'Staff', ['Staff']]] as const) items.push({ ...base, id, kind: 'weapon', name, stats: {}, effects: [], data: { types: [...data] } })
  const classes = d.classNames.flatMap((row, i) => row.flatMap((name, j) => (i > 0 && name ? [{ name, masteries: j === 0 ? [slugify(d.mappedMasteries[i - 1]!)] : [slugify(d.mappedMasteries[i - 1]!), slugify(d.mappedMasteries[j - 1]!)] }] : [])))
  return { game: 'titan-quest', version: `Titan Quest Anniversary Edition, data of ${head.date}`, generatedAt: new Date().toISOString(), aux: { tiers: d.masteryLevels, perLevel: d.skillPointIncrement, maxLevel: d.maxLevel, classes }, items: uniqueIds(items),
    sources: [{ id: 'tq-calculator', name: 'Titan Quest Calculator by ByteSquire', url, type: 'public_dataset', licence: 'MIT (code and files); game data © THQ Nordic', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Masteries and skills read by the author from the game files, for every rank. Items are not in it.' }] }
}

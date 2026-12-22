import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { commit, nums, parseCsv, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'diasurgical/DevilutionX', BRANCH = 'master', ROOT = 'assets/txtdata'
const CLASSES = [['warrior', 'Warrior'], ['rogue', 'Rogue'], ['sorcerer', 'Sorcerer']] as const
const KINDS: Record<string, string> = { Sword: 'weapon', Axe: 'weapon', Mace: 'weapon', Bow: 'weapon', Staff: 'weapon', Shield: 'shield', Helm: 'helm', LightArmor: 'armor', MediumArmor: 'armor', HeavyArmor: 'armor', Ring: 'ring', Amulet: 'amulet' }
/** Powers that add to one number. `-1` is the cursed form. */
const ADDS: Record<string, [string[], 1 | -1]> = {
  STR: [['str'], 1], MAG: [['mag'], 1], DEX: [['dex'], 1], VIT: [['vit'], 1], ATTRIBS: [['str', 'mag', 'dex', 'vit'], 1],
  LIFE: [['life'], 1], MANA: [['mana'], 1], TOHIT: [['to_hit'], 1], DAMP: [['damage_pct'], 1], DAMMOD: [['damage_flat'], 1],
  ALLRES: [['fire_res', 'lightning_res', 'magic_res'], 1], FIRERES: [['fire_res'], 1], LIGHTRES: [['lightning_res'], 1], MAGICRES: [['magic_res'], 1],
  GETHIT: [['damage_reduction'], 1], SPLLVLADD: [['spell_levels'], 1],
}
/** Powers the numbers do not cover, kept as text. */
const TEXT: Record<string, string> = {
  LIGHT: 'Larger light radius', LIGHT_CURSE: 'Smaller light radius',FASTATTACK: 'Faster attack', FASTRECOVER: 'Faster hit recovery', FASTBLOCK: 'Faster block', KNOCKBACK: 'Knocks the target back',
  STEALLIFE: 'Steals life', RNDSTEALLIFE: 'Steals a random amount of life', INDESTRUCTIBLE: 'Indestructible', NOMINSTR: 'No strength requirement', ONEHAND: 'One-handed',
  '3XDAMVDEM': 'Triple damage against demons', SPELL: 'Has spell charges', THORNS: 'Attackers take damage', ABSHALFTRAP: 'Halves damage from traps', DRAINLIFE: 'Constantly drains life',
  TARGAC: 'Changes the armor of the target', DUR: 'More durability', SETDUR: 'Fixed durability', RNDARROWVEL: 'Random arrow speed', FIRE_ARROWS: 'Shoots fire arrows',
}

type Row = Record<string, string>
const tsv = (text: string) => parseCsv(text, '\t')

/** Items of the base game. A unique takes the numbers of its base item and adds its own powers, at the best roll. */
export function diabloItems(baseText: string, uniqueText: string, attributes: Record<string, string>, sourceUrl: string): GameItem[] {
  const bases = tsv(baseText), n = (v: string | undefined) => Number(v) || 0
  const make = (base: Row, name: string, powers: [string, number, number][]): GameItem | null => {
    const kind = KINDS[base.itemType!]
    if (!kind) return null
    const stats: Record<string, number> = { damage_min: n(base.minDamage), damage_max: n(base.maxDamage), armor: n(base.maxArmor) }
    const need: Record<string, number> = { str: n(base.minStrength), mag: n(base.minMagic), dex: n(base.minDexterity) }
    let armorPct = 0, twoHanded = base.equipType === 'Two-handed'
    const effects: string[] = [], add = (k: string, v: number) => { stats[k] = (stats[k] ?? 0) + v }
    for (const [power, a, b] of powers) {
      const cursed = power.endsWith('_CURSE'), id = cursed ? power.slice(0, -6) : power
      if (power === 'ALLRESZERO') return null
      if (power === 'SETAC') stats.armor = Math.max(a, b)
      else if (power === 'ACP') armorPct += Math.max(a, b)
      else if (power === 'AC_CURSE') armorPct -= Math.min(a, b)
      else if (power === 'SETDAM') { stats.damage_min = a; stats.damage_max = b }
      else if (power === 'FIREDAM') { add('fire_damage_min', a); add('fire_damage_max', b) }
      else if (power === 'LIGHTDAM') { add('lightning_damage_min', a); add('lightning_damage_max', b) }
      else if (Object.hasOwn(ADDS, id)) { const [keys, sign] = ADDS[id]!; for (const k of keys) add(k, cursed ? -sign * Math.min(a, b) : sign * Math.max(a, b)) }
      else if (Object.hasOwn(TEXT, power)) effects.push(TEXT[power]!)
      else throw new Error(`Unknown power ${power} on ${name}`)
      if (power === 'NOMINSTR') need.str = 0
      if (power === 'ONEHAND') twoHanded = false
    }
    if (armorPct) stats.armor = Math.floor(stats.armor! * (1 + armorPct / 100))
    const classes = CLASSES.map(([id]) => id).filter((id) => {
      const max = Object.fromEntries(tsv(attributes[id]!).map((r) => [r.Attribute, n(r.Value)]))
      return need.str! <= max.maxStr! && need.mag! <= max.maxMag! && need.dex! <= max.maxDex!
    })
    return { id: slugify(name), kind, name, type: base.itemType, stats: nums(stats), effects, tags: [], sourceUrl, data: { classes, unique: slugify(name), ...(twoHanded && kind === 'weapon' && { twoHanded: true }) } }
  }
  const plain = bases.filter((r) => n(r.dropRate) > 0 && !['Ring', 'Amulet'].includes(r.itemType!)).flatMap((r) => make(r, r.name!, []) ?? [])
  const uniques = tsv(uniqueText).flatMap((u) => {
    const base = bases.find((r) => r.uniqueBaseItem === u.uniqueBaseItem && n(r.dropRate) > 0) ?? bases.find((r) => r.uniqueBaseItem === u.uniqueBaseItem)
    const powers = [0, 1, 2, 3, 4, 5].flatMap((i): [string, number, number][] => (u[`power${i}`] ? [[u[`power${i}`]!, n(u[`power${i}.value1`]), n(u[`power${i}.value2`])]] : []))
    return (base && make(base, u.name!, powers)) || []
  })
  return [...CLASSES.map(([id, name]): GameItem => ({ id, kind: 'class', name, stats: {}, effects: [], tags: [], sourceUrl })), ...uniqueIds([...uniques, ...plain])]
}

export async function diablo(): Promise<GameDataset> {
  const { sha, date, label } = await commit(REPO, BRANCH)
  const file = (path: string) => getText(raw(REPO, sha, `${ROOT}/${path}`))
  const attributes: Record<string, string> = {}
  for (const [id] of CLASSES) attributes[id] = await file(`classes/${id}/attributes.tsv`)
  const url = `https://github.com/${REPO}/tree/${sha}/${ROOT}`
  return { game: 'diablo', version: `${label} (${date})`, generatedAt: new Date().toISOString(), aux: {}, items: diabloItems(await file('items/itemdat.tsv'), await file('items/unique_itemdat.tsv'), attributes, url),
    sources: [{ id: 'devilutionx', name: 'DevilutionX', url, type: 'public_dataset', licence: 'Sustainable Use License 1.0: non-commercial use only. Diablo © Blizzard Entertainment', reliability: 'medium', verifiedAt: today(), notes: `Item and class tables of an open-source re-implementation at commit ${sha.slice(0, 10)}. They are not official game files.` }] }
}

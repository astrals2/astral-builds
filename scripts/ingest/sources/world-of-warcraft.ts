import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson, getText } from '../http'
import { clean, commit, nums, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'simulationcraft/simc', REF = 'midnight', TIER = 'MID2'
const SLOTS = ['head', 'neck', 'shoulders', 'back', 'chest', 'wrists', 'hands', 'waist', 'legs', 'feet', 'finger1', 'finger2', 'trinket1', 'trinket2', 'main_hand', 'off_hand']
const CLASSES: Record<string, string> = { deathknight: 'Death Knight', demonhunter: 'Demon Hunter', druid: 'Druid', evoker: 'Evoker', hunter: 'Hunter', mage: 'Mage', monk: 'Monk', paladin: 'Paladin', priest: 'Priest', rogue: 'Rogue', shaman: 'Shaman', warlock: 'Warlock', warrior: 'Warrior' }
const TOTALS = { strength: 'strength', agility: 'agility', intellect: 'intellect', stamina: 'stamina', crit: 'crit_rating', haste: 'haste_rating', mastery: 'mastery_rating', versatility: 'versatility_rating' }
/** Lines of the priority list that are not abilities. */
const NOT_ABILITY = /^(auto_|use_|call_action_list|run_action_list|variable|snapshot_stats|potion|invoke_external|wait|pool_resource|cancel_|food|flask|augmentation)/

/** The simulator writes names as identifiers: `death_strike`. */
const words = (id: string) => clean(id.replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase()), 80)

export function wowItems(files: { text: string; url: string }[]): GameItem[] {
  const out: GameItem[] = [], gearSeen = new Set<string>()
  for (const { text, url } of files) {
    const fields = new Map([...text.matchAll(/^([a-z_0-9]+)=(.*)$/gm)].map((m) => [m[1]!, m[2]!.trim()]))
    const role = Object.keys(CLASSES).find((c) => fields.has(c)), spec = fields.get('spec')
    if (!role || !spec) continue
    const className = CLASSES[role]!
    // `MID2_Death_Knight_Blood_San'layn`: what follows class and specialisation is the hero tree or variant.
    const variant = words(fields.get(role)!.replace(/"/g, '').replace(new RegExp(`^${TIER}_`), '').replace(new RegExp(`^${className.replace(' ', '_')}_`, 'i'), '').replace(new RegExp(`^${spec}_?`, 'i'), ''))
    const titled = (v: string) => `${words(spec)} ${className}${v ? ` (${v})` : ''}`
    // Two files can declare the same actor with different gear.
    const name = out.some((i) => i.id === slugify(titled(variant))) ? titled(`${variant}, second profile`) : titled(variant), id = slugify(name)
    const gear: Record<string, string> = {}, pieces: GameItem[] = []
    for (const slot of SLOTS) {
      const [piece, ...rest] = (fields.get(slot) ?? '').split(',')
      if (!piece) continue
      const level = Number(rest.find((r) => r.startsWith('ilevel='))?.slice(7)), kind = slot.replace(/[12]$/, '').replace('_', '-')
      const itemId = `${slugify(piece.replace(/_/g, ' '))}-${kind}${level ? `-${level}` : ''}`
      gear[slot] = itemId
      if (gearSeen.has(itemId)) continue
      gearSeen.add(itemId)
      pieces.push({ id: itemId, kind, name: words(piece), stats: nums({ item_level: level }), effects: [], tags: [], sourceUrl: url })
    }
    const totals = nums(Object.fromEntries(Object.entries(TOTALS).map(([to, from]) => [to, Number(new RegExp(`^# gear_${from}=(\\d+)`, 'm').exec(text)?.[1])])))
    const consumables = ['potion', 'flask', 'food', 'augmentation'].flatMap((k) => { const v = fields.get(k); return v && v !== 'disabled' ? [words(v.replace(/_\d+$/, ''))] : [] })
    const abilities = [...new Set([...text.matchAll(/^actions[.a-z_0-9]*\+?=\/?([a-z_0-9]+)/gm)].map((m) => m[1]!).filter((a) => !NOT_ABILITY.test(a)))].slice(0, 12).map(words)
    const talents = clean(fields.get('talents'), 300)
    const effects = [talents && `Talent import string: ${talents}`, consumables.length > 0 && `Consumables: ${consumables.join(', ')}`, abilities.length > 0 && `Abilities in the priority list: ${abilities.join(', ')}`].filter((e): e is string => !!e)
    out.push({ id, kind: 'profile', name, type: className, stats: {}, effects: [], tags: [className, words(fields.get('role') ?? '')].filter(Boolean), sourceUrl: url, data: { gear: { ...gear, talents: `${id}-talents` }, totals } },
      ...pieces, { id: `${id}-talents`, kind: 'talents', name: `Talents: ${name}`, stats: {}, effects, tags: [], sourceUrl: url, data: { classes: [id] } })
  }
  return uniqueIds(out)
}

export async function worldOfWarcraft(): Promise<GameDataset> {
  const version = await commit(REPO, REF)
  const list = await getJson<{ name: string }[]>(`https://api.github.com/repos/${REPO}/contents/profiles/${TIER}?ref=${version.sha}`)
  const files: { text: string; url: string }[] = []
  for (const { name } of list.filter((f) => f.name.endsWith('.simc'))) {
    const path = `profiles/${TIER}/${name}`
    files.push({ text: await getText(raw(REPO, version.sha, path)), url: `https://github.com/${REPO}/blob/${version.sha}/${encodeURI(path)}` })
  }
  return { game: 'world-of-warcraft', version: `SimulationCraft ${TIER} profiles of ${version.date}`, generatedAt: new Date().toISOString(), aux: {}, items: wowItems(files),
    sources: [{ id: 'simc', name: 'SimulationCraft', url: `https://github.com/${REPO}`, type: 'public_dataset', licence: 'GPL-3.0. World of Warcraft © Blizzard Entertainment', reliability: 'medium', verifiedAt: today(), notes: 'Default raid profiles used for simulation. Item names are the simulator’s identifiers written as words.' }] }
}

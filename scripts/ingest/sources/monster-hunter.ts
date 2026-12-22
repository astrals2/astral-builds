import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson, getText } from '../http'
import { clean, nums, parseCsv, slugify, today } from '../util'

/* eslint-disable @typescript-eslint/no-explicit-any -- upstream payloads are untyped; output is validated by datasetSchema */
type Any = any
const materials = (c: Any) =>
  clean([...(c?.craftingMaterials ?? c?.materials ?? []), ...(c?.upgradeMaterials ?? [])].map((m: Any) => `${m.quantity}x ${m.item.name}`).join(', '), 1000) || undefined
const title = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

/* ---------- World: MHWorldData spreadsheets ---------- */
type Row = Record<string, string>
const WORLD = 'https://raw.githubusercontent.com/gatheringhallstudios/MHWorldData/master/source_data'
const REPO = 'https://github.com/gatheringhallstudios/MHWorldData'
/** The game shows raw multiplied by a constant for each weapon type. */
const BLOAT: Record<string, number> = { 'great-sword': 4.8, 'long-sword': 3.3, 'sword-and-shield': 1.4, 'dual-blades': 1.4, hammer: 5.2, 'hunting-horn': 4.2, lance: 2.3, gunlance: 2.3, 'switch-axe': 3.5, 'charge-blade': 3.6, 'insect-glaive': 3.1, 'light-bowgun': 1.3, 'heavy-bowgun': 1.5, bow: 1.2 }
export const trueRaw = (type: string, shown: number) => Math.round(shown / BLOAT[type]!)
const COLOURS = ['red', 'orange', 'yellow', 'green', 'blue', 'white', 'purple'] as const
type Bar = Record<(typeof COLOURS)[number], number>
/** The source lists the bar at Handicraft 5. Each level below it removes ten units from the end. */
export function handicraftBars(full: Bar, maxed: boolean): Bar[] {
  return Array.from({ length: 6 }, (_, level) => {
    const bar = { ...full }
    let cut = maxed ? 0 : (5 - level) * 10
    for (const c of [...COLOURS].reverse()) { const n = Math.min(cut, bar[c]); bar[c] -= n; cut -= n }
    return bar
  })
}
const ROMAN: Record<string, string> = { I: '1', II: '2', III: '3', IV: '4', V: '5' }
/** Addresses stay as they were under the previous source, which wrote "Buster Sword 1". */
const worldId = (name: string) => slugify(name.replace(/ (I{1,3}|IV|V)$/, (_, n: string) => ` ${ROMAN[n]}`))
const skillsIn = (r: Row) => [1, 2].filter((i) => r[`skill${i}_name`]).map((i) => ({ name: r[`skill${i}_name`]!, level: Number(r[`skill${i}_level`]) }))
const slotsIn = (r: Row) => [r.slot_1, r.slot_2, r.slot_3].map(Number).filter(Boolean)
const recipe = (rows: Row[] = []) => clean(rows.flatMap((r) => [1, 2, 3, 4].filter((i) => r[`item${i}_name`]).map((i) => `${r[`item${i}_qty`]}x ${r[`item${i}_name`]}`)).join(', '), 1000) || undefined

export async function world(): Promise<GameDataset> {
  const [weapons, sharpness, weaponCraft, armor, armorSkills, armorCraft, sets, bonuses, skills, levels, texts, charms, charmCraft, decos] = (await Promise.all(
    ['weapons/weapon_base', 'weapons/weapon_sharpness', 'weapons/weapon_craft', 'armors/armor_base', 'armors/armor_skills_ext', 'armors/armor_craft_ext', 'armors/armorset_base', 'armors/armorset_bonus_base',
      'skills/skill_base', 'skills/skill_levels', 'skills/skill_base_translations', 'charms/charm_base', 'charms/charm_craft', 'decorations/decoration_base'].map((f) => getText(`${WORLD}/${f}.csv`)))).map((t) => parseCsv(t)) as Row[][]
  const items: GameItem[] = [], group = (rows: Row[], key: (r: Row) => string) => Map.groupBy(rows, key)
  const bars = new Map(sharpness!.map((r) => [`${r.base_name_en}|${r.weapon_type}`, r])), crafts = group(weaponCraft!, (r) => `${r.base_name_en}|${r.weapon_type}`)
  for (const w of weapons!) {
    const key = `${w.name_en}|${w.weapon_type}`, bar = bars.get(key), type = w.weapon_type!, hidden = w.element_hidden === 'TRUE'
    const elements = [1, 2].filter((i) => w[`element${i}`]).map((i) => ({ type: w[`element${i}`]!.toLowerCase(), damage: Number(w[`element${i}_attack`]), hidden }))
    items.push({
      id: worldId(w.name_en!), kind: 'weapon', name: w.name_en!, type: title(type), rarity: w.rarity,
      stats: nums({ raw: trueRaw(type, Number(w.attack)), display: Number(w.attack), affinity: Number(w.affinity), defense: Number(w.defense), ...Object.fromEntries(elements.map((e) => [`element_${e.type}${hidden ? '_hidden' : ''}`, e.damage / 10])) }),
      effects: [], tags: [w.elderseal && `elderseal ${w.elderseal}`].filter(Boolean) as string[], acquisition: recipe(crafts.get(key)), sourceUrl: REPO,
      data: { type, slots: slotsIn(w), sharpness: bar ? handicraftBars(Object.fromEntries(COLOURS.map((c) => [c, Number(bar[c])])) as Bar, bar.maxed === 'TRUE') : null, element: elements[0] ?? null },
    })
  }
  const setOf = new Map(sets!.flatMap((s) => ['head', 'chest', 'arms', 'waist', 'legs'].filter((k) => s[k]).map((k) => [s[k]!, s] as const)))
  const own = new Map(armorSkills!.map((r) => [r.base_name_en!, skillsIn(r)])), made = group(armorCraft!, (r) => r.base_name_en!)
  for (const a of armor!) {
    const set = setOf.get(a.name_en!), rank = { LR: 'low', HR: 'high', MR: 'master' }[set?.rank ?? ''], list = own.get(a.name_en!) ?? []
    items.push({
      id: worldId(a.name_en!), kind: a.type === 'arms' ? 'gloves' : a.type!, name: a.name_en!, type: rank && `${title(rank)} rank`, rarity: a.rarity,
      stats: nums({ defense: Number(a.defense_max), defense_base: Number(a.defense_base), ...Object.fromEntries(['fire', 'water', 'thunder', 'ice', 'dragon'].map((e) => [`res_${e}`, Number(a[`defense_${e}`])])) }),
      effects: list.map((s) => `${s.name} +${s.level}`), tags: [set?.name_en].filter(Boolean) as string[], acquisition: recipe(made.get(a.name_en!)), sourceUrl: REPO,
      data: { rank: rank ?? null, slots: slotsIn(a), skills: list, set: set?.bonus || null },
    })
  }
  const charmMade = group(charmCraft!, (r) => r.base_name_en!)
  for (const c of charms!) items.push({ id: worldId(c.name_en!), kind: 'charm', name: c.name_en!, rarity: c.rarity, stats: {}, effects: skillsIn(c).map((s) => `${s.name} +${s.level}`), tags: [], acquisition: recipe(charmMade.get(c.name_en!)), sourceUrl: REPO, data: { skills: skillsIn(c) } })
  for (const d of decos!) items.push({ id: worldId(d.name_en!), kind: 'decoration', name: d.name_en!, rarity: d.rarity, stats: { slot: Number(d.slot) }, effects: skillsIn(d).map((s) => `${s.name} +${s.level}`), tags: [], sourceUrl: REPO, data: { slot: Number(d.slot), skills: skillsIn(d) } })
  const ranks = group(levels!, (r) => r.base_name_en!), about = new Map(texts!.map((r) => [r.name_en!, r.description_en!]))
  const textOf = (name: string) => clean(ranks.get(name)?.[0]?.description_en, 300)
  return {
    game: 'monster-hunter-world', version: 'Iceborne', generatedAt: today(), items,
    sources: [{ id: 'mhworlddata', name: 'MHWorldData', url: REPO, type: 'public_dataset', licence: 'MIT (code and spreadsheets); game data © Capcom', reliability: 'high', verifiedAt: today(), notes: 'Community spreadsheets behind the MHWorldDatabase app. Includes Master Rank weapons. Factual values only; images are not copied.' }],
    aux: {
      // `secret`: levels that only count while the skill named in `unlockedBy` is active.
      skills: Object.fromEntries(skills!.map((s) => [s.name_en!, { description: clean(about.get(s.name_en!), 300), ranks: (ranks.get(s.name_en!) ?? []).map((r) => ({ level: Number(r.level), text: clean(r.description_en, 300) })),
        ...(Number(s.secret) && { secret: Number(s.secret), unlockedBy: skills!.find((u) => u.unlocks === s.name_en)?.name_en }) }])),
      sets: Object.fromEntries(bonuses!.map((b) => [b.name_en!, [1, 2].filter((i) => b[`skill${i}_name`]).map((i) => ({ pieces: Number(b[`skill${i}_required`]), skill: b[`skill${i}_name`]!, level: 1, text: textOf(b[`skill${i}_name`]!) }))])),
    },
  }
}

/* ---------- Wilds: mhdb.io ---------- */
export async function wilds(): Promise<GameDataset> {
  const base = 'https://wilds.mhdb.io/en'
  const [weapons, armor, skills, decos, charms] = await Promise.all(
    ['weapons', 'armor', 'skills', 'decorations', 'charms'].map((p) => getJson<Any[]>(`${base}/${p}`)))
  const items: GameItem[] = []
  const skillList = (list: Any[]) => (list ?? []).map((s) => ({ name: s.skill.name as string, level: s.level as number }))
  const effects = (list: Any[]) => (list ?? []).map((s) => clean(`${s.skill.name} +${s.level}: ${s.description ?? ''}`, 400))
  for (const w of weapons!) {
    const special = (w.specials ?? []).find((s: Any) => !s.hidden)
    items.push({
      id: slugify(w.name), kind: 'weapon', name: w.name, type: title(w.kind), rarity: String(w.rarity), description: clean(w.description, 300),
      stats: nums({ raw: w.damage.raw, display: w.damage.display, affinity: w.affinity, defense: w.defenseBonus,
        ...Object.fromEntries((w.specials ?? []).map((s: Any) => [`${s.kind === 'element' ? 'element' : 'status'}_${s.element ?? s.status}${s.hidden ? '_hidden' : ''}`, s.damage.raw])) }),
      effects: effects(w.skills), tags: [w.series?.name].filter(Boolean), acquisition: materials(w.crafting), sourceUrl: `${base}/weapons/${w.id}`,
      data: { type: w.kind, slots: w.slots ?? [], sharpness: w.sharpness ? [w.sharpness] : null, skills: skillList(w.skills),
        element: special ? { type: special.element ?? special.status, kind: special.kind, damage: special.damage.raw * 10 } : null },
    })
  }
  for (const a of armor!) {
    const own = a.skills.filter((s: Any) => s.skill.kind === 'armor' || !s.setPiecesRequired)
    items.push({
      id: slugify(a.name), kind: a.kind === 'arms' ? 'gloves' : a.kind, name: a.name, type: `${title(a.rank)} rank`, rarity: String(a.rarity), description: clean(a.description, 300),
      stats: nums({ defense: a.defense.max, defense_base: a.defense.base, ...Object.fromEntries(Object.entries(a.resistances).map(([k, v]) => [`res_${k}`, v])) }),
      effects: effects(own), tags: [a.armorSet?.name].filter(Boolean), acquisition: materials(a.crafting), sourceUrl: `${base}/armor/${a.id}`,
      data: { rank: a.rank, slots: a.slots, skills: skillList(own), sets: [...new Set(a.skills.filter((s: Any) => s.skill.kind === 'set' || s.skill.kind === 'group').map((s: Any) => s.skill.name))] },
    })
  }
  for (const c of charms!) for (const r of c.ranks) items.push({
    id: slugify(r.name), kind: 'charm', name: r.name, rarity: String(r.rarity), stats: {}, effects: effects(r.skills), tags: [],
    acquisition: materials(r.crafting), sourceUrl: `${base}/charms/${c.id}`, data: { skills: skillList(r.skills) },
  })
  for (const d of decos!) items.push({
    id: slugify(d.name), kind: d.kind === 'weapon' ? 'weapon-decoration' : 'armor-decoration', name: d.name, rarity: String(d.rarity), stats: { slot: d.slot },
    effects: effects(d.skills), tags: [], sourceUrl: `${base}/decorations/${d.id}`, data: { slot: d.slot, skills: skillList(d.skills) },
  })
  const sets: Record<string, Any[]> = {}
  for (const s of skills!) if (s.kind === 'set' || s.kind === 'group')
    sets[s.name] = s.ranks.map((r: Any) => ({ pieces: r.setPiecesRequired, skill: r.name, level: r.level, text: clean(r.description, 300) }))
  return {
    game: 'monster-hunter-wilds', version: `API snapshot ${today()}`, generatedAt: today(), items,
    sources: [{ id: 'mhdb-wilds', name: 'Monster Hunter Wilds API (mhdb.io)', url: 'https://docs.wilds.mhdb.io/', type: 'public_dataset', licence: 'GPL-3.0 (mhdb-wilds-data repository)', reliability: 'high', verifiedAt: today(), notes: 'Community-run API. It does not report the game patch, so the snapshot date is used as the version.' }],
    aux: { sets, skills: Object.fromEntries(skills!.map((s) => [s.name, { description: clean(s.description, 300), kind: s.kind, ranks: s.ranks.map((r: Any) => ({ level: r.level, text: clean(r.description, 300) })) }])) },
  }
}

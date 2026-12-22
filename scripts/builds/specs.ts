/** What each published build is for. Titles, limits and starting points; no numbers that come from a game. */
import { readFileSync } from 'node:fs'
import type { GameDataset, GameItem, InputValue } from '../../src/core/types'
import { getAdapter } from '../../src/games/registry'
import { GAMES } from './games'

/** Games named on the command line. None means all of them. */
export const wanted = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--only')

export const load = (s: string) => JSON.parse(readFileSync(`data/games/${s}.json`, 'utf8')) as GameDataset
export const range = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`)
export interface Spec {
  game: string; slug: string; title: string; category: string; objective: string; difficulty: number | null; bulk?: boolean; summary: string; when: string; avoid: string; adapt: string
  equip: Record<string, string>; inputs?: Record<string, InputValue>; slots?: string[]; pool?: (i: GameItem) => boolean; allocate?: boolean; limits?: { metric: string; max?: number; min?: number }[]
}
export const MODS = range('mod-', 8), ARMOUR = ['head', 'chest', 'gloves', 'waist', 'legs', 'charm']
const plainMods = (i: GameItem) => !/^Primed |^Galvanized /.test(i.name)
const mhPool = (type: string, rank: RegExp, rarity: number) => (i: GameItem) => (i.kind === 'weapon' ? i.type === type && Number(i.rarity) <= rarity : ['charm', 'decoration', 'weapon-decoration', 'armor-decoration'].includes(i.kind) || rank.test(i.type ?? ''))
export const SPECS: Spec[] = [
  { game: 'warframe', slug: 'soma-prime-sustained-damage', title: 'Soma Prime: sustained damage', category: 'critical', objective: 'sustained_dps', difficulty: 3, equip: { weapon: 'soma-prime' }, slots: MODS,
    summary: 'Mods chosen for damage over whole magazines, reload included.', when: 'Long fights where you empty several magazines.', avoid: 'Heavily armoured targets: enemy armour is not part of this calculation.', adapt: 'Swap Primed and Galvanized mods for their basic versions while you farm them.' },
  { game: 'warframe', slug: 'soma-prime-starter-mods', title: 'Soma Prime: no Primed or Galvanized mods', category: 'critical', objective: 'sustained_dps', difficulty: 1, equip: { weapon: 'soma-prime' }, slots: MODS, pool: plainMods,
    summary: 'The same search, limited to mods that are not Primed or Galvanized.', when: 'Before you own expensive mods.', avoid: 'Assuming every mod here is quick to get: check where each one drops.', adapt: 'Replace each mod with its Primed or Galvanized version as you get it.' },
  { game: 'warframe', slug: 'hek-burst-damage', title: 'Hek: burst damage', category: 'primary', objective: 'burst_dps', difficulty: 2, equip: { weapon: 'hek' }, slots: MODS, pool: plainMods,
    summary: 'Highest damage while the magazine lasts, without Primed or Galvanized mods.', when: 'Short, close fights.', avoid: 'Long fights: the small magazine makes sustained damage much lower.', adapt: 'If reloading hurts, optimise for sustained DPS instead.' },
  { game: 'warframe', slug: 'nikana-prime-melee-damage', title: 'Nikana Prime: melee damage', category: 'melee', objective: 'burst_dps', difficulty: 2, equip: { weapon: 'nikana-prime' }, slots: MODS, pool: plainMods,
    summary: 'Melee mods ranked by calculated damage per second, without combo multipliers.', when: 'General melee use with light attacks.', avoid: 'Heavy-attack builds: combo and stance multipliers are not modelled.', adapt: 'Turn on conditional bonuses to compare mods that need stacks.' },
  { game: 'elden-ring', slug: 'uchigatana-blood-level-125', title: 'Uchigatana, Blood: level 125', category: 'bleed', objective: 'bleed', difficulty: 2, equip: { weapon: 'uchigatana' }, allocate: true,
    inputs: { class: 'Samurai', vigor: 50, mind: 15, endurance: 25, str: 12, dex: 30, int: 9, fai: 8, arc: 55, affinity: 'Blood', upgrade: 25 }, limits: [{ metric: 'ar_total', min: 450 }],
    summary: 'Points placed for the most hemorrhage build-up while keeping at least 450 attack rating.', when: 'Enemies that can bleed.', avoid: 'Enemies immune to hemorrhage, where a Keen affinity does more.', adapt: 'Below level 125, take points out of vigor last.' },
  { game: 'elden-ring', slug: 'moonveil-level-125', title: 'Moonveil: level 125', category: 'intelligence', objective: 'ar_total', difficulty: 2, equip: { weapon: 'moonveil' }, allocate: true,
    inputs: { class: 'Astrologer', vigor: 40, mind: 25, endurance: 20, str: 12, dex: 30, int: 61, fai: 7, arc: 9, upgrade: 10 }, summary: 'Attribute split that gives Moonveil its highest attack rating at this level.', when: 'Mixed melee and sorcery play.', avoid: 'Targets that resist magic.', adapt: 'If you mainly cast, move Dexterity into Intelligence: spells scale with your staff, not with this number.' },
  { game: 'elden-ring', slug: 'greatsword-heavy-two-handed', title: 'Greatsword, Heavy: two-handed', category: 'strength', objective: 'ar_total', difficulty: 1, equip: { weapon: 'greatsword' }, allocate: true,
    inputs: { class: 'Hero', vigor: 50, mind: 10, endurance: 35, str: 60, dex: 12, int: 7, fai: 8, arc: 11, affinity: 'Heavy', upgrade: 25, two_handing: true }, summary: 'Two-handing multiplies Strength by 1.5, so points stop paying off sooner than on paper.', when: 'Slow, heavy hits with both hands.', avoid: 'One-handed use with a shield: the split changes.', adapt: 'Turn off two-handing in the simulator to see the one-handed split.' },
  { game: 'monster-hunter-world', slug: 'great-sword-weak-point', title: 'Great Sword: weak-point raw', category: 'great-sword', objective: 'efr', difficulty: 4, equip: {}, slots: ['weapon', ...ARMOUR, ...range('deco-', 18)], pool: mhPool('Great Sword', /Master/, 12), inputs: { weak_point: true, motion_value: 218, hitzone_raw: 60 },
    summary: 'Master rank set searched for effective raw while hitting weak points.', when: 'Monsters whose weak point you can reach reliably.', avoid: 'Fights where you mostly hit hard parts.', adapt: 'Swap decorations you do not own: the optimizer accepts a list of what you have.' },
  { game: 'monster-hunter-world', slug: 'dual-blades-element', title: 'Dual Blades: fire element', category: 'dual-blades', objective: 'element', difficulty: 3, equip: {}, slots: ['weapon', ...ARMOUR, ...range('deco-', 18)], pool: (i) => mhPool('Dual Blades', /Master/, 12)(i) && (i.kind !== 'weapon' || !!i.stats.element_fire),
    summary: 'Fire damage per hit for a weapon that lands many small hits.', when: 'Monsters weak to fire.', avoid: 'Monsters that resist fire. Build one set per element.', adapt: 'Repeat the search with a weapon of another element.' },
  { game: 'monster-hunter-wilds', slug: 'great-sword-weak-point', title: 'Great Sword: weak-point raw', category: 'great-sword', objective: 'efr', difficulty: 4, equip: {}, slots: ['weapon', ...ARMOUR, ...range('weapon-deco-', 3), ...range('armor-deco-', 15)], pool: mhPool('Great Sword', /High/, 12), inputs: { weak_point: true, motion_value: 160, hitzone_raw: 60 },
    summary: 'High rank set searched for effective raw while hitting weak points.', when: 'Monsters whose weak point you can reach reliably.', avoid: 'Fights where you mostly hit hard parts.', adapt: 'Turn on wounds in the simulator to see how much more affinity you get.' },
  { game: 'monster-hunter-wilds', slug: 'bow-always-on-raw', title: 'Bow: raw without conditions', category: 'bow', objective: 'efr', difficulty: 2, equip: {}, slots: ['weapon', ...ARMOUR, ...range('weapon-deco-', 3), ...range('armor-deco-', 15)], pool: mhPool('Bow', /High/, 12),
    summary: 'Counts only skills that are always active, so the number does not depend on play.', when: 'Learning a weapon, or judging a set without best-case assumptions.', avoid: 'Elemental bow play: this search ignores element.', adapt: 'Turn on conditional skills to see the ceiling.' },
  { game: 'genshin-impact', slug: 'hu-tao-charged-attack', title: 'Hu Tao: charged attack', category: 'main-dps', objective: 'average', difficulty: 3, equip: { character: 'hu-tao' }, slots: ['weapon', 'set-1', 'set-2', 'sands', 'goblet', 'circlet'], inputs: { talent: 'normal-charged-attack', damage_type: 'element', reaction: 'amp15' },
    summary: 'Weapon, sets, main stats and substats chosen for one charged attack with Vaporize.', when: 'Teams that apply Hydro steadily.', avoid: 'Reading this as a full rotation: her skill converts HP to ATK, and that is not modelled.', adapt: 'If you keep her below 50% HP or bring Hydro shields, set "Four-piece set effects" to all conditions and compare again.' },
  { game: 'genshin-impact', slug: 'ganyu-frostflake-arrow', title: 'Ganyu: Frostflake Arrow', category: 'main-dps', objective: 'average', difficulty: 2, equip: { character: 'ganyu' }, slots: ['weapon', 'set-1', 'set-2', 'sands', 'goblet', 'circlet'], inputs: { talent: 'normal-frostflake-arrow-dmg' },
    summary: 'Weapon, sets, main stats and substats chosen for one fully charged arrow.', when: 'Ranged play with time to aim.', avoid: 'Mobile enemies that interrupt charging.', adapt: 'For Melt teams, set the reaction and raise Elemental Mastery.' },
  { game: 'destiny-2', slug: 'warlock-prismatic-grenade-stat', title: 'Warlock, Prismatic: grenade stat', category: 'ability', objective: 'stat_grenade', difficulty: 2, equip: {}, slots: ['aspect-1', 'aspect-2', ...range('fragment-', 5)], inputs: { class: 'Warlock', subclass: 'Prismatic' },
    summary: 'Aspects, fragments and mods that raise the Grenade stat the most. Stats only; no damage claim.', when: 'You want the stat without changing armour.', avoid: 'Judging fragments by stats alone: read their effects first.', adapt: 'Replace any fragment whose effect you need more than its stat.' },
]

/* ---------- one build per weapon, character or subclass ---------- */
// No difficulty: nobody has played these, so there is nothing to base a rating on.
const data = (g: string) => load(g).items
const slugify = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const bulk = (s: Pick<Spec, 'game' | 'title' | 'category' | 'objective' | 'equip' | 'summary' | 'when'> & Partial<Spec>) =>
  SPECS.push({ avoid: 'Treating it as proven best: check what the calculation leaves out.', adapt: 'Open it in the builder and swap what you do not own.', ...s, summary: `${s.summary} Found by search, not play-tested.`, slug: slugify(`auto-${s.title}`), difficulty: null, bulk: true })

for (const w of data('warframe').filter((i) => ['primary', 'secondary', 'melee'].includes(i.kind)))
  bulk({ game: 'warframe', title: `${w.name}: ${w.kind === 'melee' ? 'damage' : 'sustained damage'}`, category: w.kind, objective: w.kind === 'melee' ? 'burst_dps' : 'sustained_dps', equip: { weapon: w.id }, slots: MODS,
    summary: 'Mods chosen for the highest calculated damage per second.', when: 'General use, as a starting point for your own setup.' })

for (const w of data('elden-ring').filter((i) => i.kind === 'weapon' && !/Shield$|^Torch$/.test(i.type ?? ''))) {
  const caster = /Staff|Seal/.test(w.type ?? '')
  bulk({ game: 'elden-ring', title: `${w.name}: level 125`, category: 'pve', objective: caster ? 'spell_scaling' : 'ar_total', equip: { weapon: w.id }, allocate: true,
    inputs: { class: 'Wretch', vigor: 50, mind: 15, endurance: 25, str: 23, dex: 23, int: 23, fai: 23, arc: 22, upgrade: 25 },
    summary: `Attribute points placed for the highest ${caster ? 'spell scaling' : 'attack rating'} at level 125.`, when: 'Planning a level 125 character around this weapon.' })
}

for (const c of data('genshin-impact').filter((i) => i.kind === 'character')) {
  const all = (c.data?.hits ?? []) as { id: string; group: string; label: string; times: number; values: number[] }[]
  const group = ['Burst', 'Skill', 'Normal'].find((g) => all.some((h) => h.group === g))
  const hit = all.filter((h) => h.group === group).sort((a, b) => b.values[9]! * b.times - a.values[9]! * a.times)[0]
  if (hit) bulk({ game: 'genshin-impact', title: `${c.name}: ${group === 'Normal' ? 'attack' : group!.toLowerCase()} damage`, category: 'main-dps', objective: 'average', equip: { character: c.id }, slots: ['weapon', 'set-1', 'set-2', 'sands', 'goblet', 'circlet'], inputs: { talent: hit.id },
    summary: `Weapon, sets, main stats and substats chosen for "${hit.label}". Weapon passives are not counted.`, when: 'Building this character around this hit.' })
}

for (const [game, rank] of [['monster-hunter-world', /Master/], ['monster-hunter-wilds', /High/]] as const) {
  const slots = ['weapon', ...ARMOUR, ...(game === 'monster-hunter-world' ? range('deco-', 18) : [...range('weapon-deco-', 3), ...range('armor-deco-', 15)])]
  const all = data(game)
  for (const type of [...new Set(all.filter((i) => i.kind === 'weapon').map((i) => i.type!))]) {
    const category = slugify(type === 'Sword Shield' ? 'Sword and Shield' : type), pool = mhPool(type, rank, 12)
    bulk({ game, title: `${type}: raw without conditions`, category, objective: 'efr', equip: {}, slots, pool, summary: 'Effective raw from skills that are always active.', when: 'A set whose number does not depend on play.' })
    for (const el of ['fire', 'water', 'thunder', 'ice', 'dragon']) {
      const has = (i: GameItem) => pool(i) && (i.kind !== 'weapon' || !!i.stats[`element_${el}`])
      if (all.some((i) => i.kind === 'weapon' && has(i))) bulk({ game, title: `${type}: ${el} element`, category, objective: 'element', equip: {}, slots, pool: has, summary: `Highest calculated ${el} element per hit.`, when: `Monsters weak to ${el}.` })
    }
  }
}

for (const cls of ['Titan', 'Hunter', 'Warlock']) for (const sub of ['Prismatic', 'Solar', 'Arc', 'Void', 'Stasis', 'Strand']) for (const stat of ['grenade', 'super', 'melee'])
  bulk({ game: 'destiny-2', title: `${cls}, ${sub}: ${stat} stat`, category: 'ability', objective: `stat_${stat}`, equip: {}, slots: ['aspect-1', 'aspect-2', ...range('fragment-', 5)], inputs: { class: cls, subclass: sub },
    summary: `Aspects, fragments and mods that raise the ${stat} stat the most. Stats only; no damage claim.`, when: 'You want the stat without changing armour.' })

/* ---------- games with a file of their own ---------- */
for (const [game, g] of Object.entries(GAMES)) {
  if (wanted.length && !wanted.includes(game)) continue
  const d = load(game), slots = getAdapter(game)!.slots.map((x) => x.id)
  const origin = g.origin ?? 'Found by search, not play-tested.'
  // The database takes 300 characters: the description is cut, never the note on where the build comes from.
  const fit = (s: string) => s.length + origin.length < 300 ? s : `${s.slice(0, 298 - origin.length).trimEnd()}…`
  for (const q of g.specs(d)) SPECS.push({
    avoid: 'Treating it as proven best: check what the calculation leaves out.', adapt: 'Open it in the builder and swap what you do not own.', slots: slots.filter((id) => !q.equip[id]),
    ...q, game, summary: `${fit(q.summary)} ${origin}`, slug: slugify(q.title), difficulty: null, bulk: true })
}

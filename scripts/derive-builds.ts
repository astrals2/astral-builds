/** Produces data/builds.json and data/guides.json. Every number in them comes out of the engine, so re-running reproduces them. */
import { readFileSync, writeFileSync } from 'node:fs'
import { contributions } from '../src/core/analysis'
import { defaultConfig, evaluate, formatValue, indexItems } from '../src/core/engine'
import { optimize } from '../src/core/optimizer'
import type { BuildConfig, GameAdapter, GameDataset, GameItem, InputValue } from '../src/core/types'
import { growth } from '../src/games/elden-ring'
import { getAdapter } from '../src/games/registry'

const load = (s: string) => JSON.parse(readFileSync(`data/games/${s}.json`, 'utf8')) as GameDataset
const range = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`)
interface Spec {
  game: string; slug: string; title: string; category: string; objective: string; difficulty: number | null; bulk?: boolean; summary: string; when: string; avoid: string; adapt: string
  equip: Record<string, string>; inputs?: Record<string, InputValue>; slots?: string[]; pool?: (i: GameItem) => boolean; allocate?: boolean; limits?: { metric: string; max?: number; min?: number }[]
}
const MODS = range('mod-', 8), ARMOUR = ['head', 'chest', 'gloves', 'waist', 'legs', 'charm']
const plainMods = (i: GameItem) => i.kind !== 'mod' || !/^Primed |^Galvanized /.test(i.name)
const mhPool = (type: string, rank: RegExp, rarity: number) => (i: GameItem) => (i.kind === 'weapon' ? i.type === type && Number(i.rarity) <= rarity : ['charm', 'decoration', 'weapon-decoration', 'armor-decoration'].includes(i.kind) || rank.test(i.type ?? ''))
const SPECS: Spec[] = [
  { game: 'warframe', slug: 'soma-prime-sustained-damage', title: 'Soma Prime: sustained damage', category: 'critical', objective: 'sustained_dps', difficulty: 3, equip: { weapon: 'soma-prime', warframe: 'rhino-prime' }, slots: MODS,
    summary: 'Mods chosen for damage over whole magazines, reload included.', when: 'Long fights where you empty several magazines.', avoid: 'Heavily armoured targets: enemy armour is not part of this calculation.', adapt: 'Swap Primed and Galvanized mods for their basic versions while you farm them.' },
  { game: 'warframe', slug: 'soma-prime-starter-mods', title: 'Soma Prime: no Primed or Galvanized mods', category: 'critical', objective: 'sustained_dps', difficulty: 1, equip: { weapon: 'soma-prime' }, slots: MODS, pool: plainMods,
    summary: 'The same search, limited to mods that are not Primed or Galvanized.', when: 'Before you own expensive mods.', avoid: 'Assuming every mod here is quick to get: check where each one drops.', adapt: 'Replace each mod with its Primed or Galvanized version as you get it.' },
  { game: 'warframe', slug: 'hek-burst-damage', title: 'Hek: burst damage', category: 'primary', objective: 'burst_dps', difficulty: 2, equip: { weapon: 'hek' }, slots: MODS, pool: plainMods,
    summary: 'Highest damage while the magazine lasts, without Primed or Galvanized mods.', when: 'Short, close fights.', avoid: 'Long fights: the small magazine makes sustained damage much lower.', adapt: 'If reloading hurts, optimise for sustained DPS instead.' },
  { game: 'warframe', slug: 'nikana-prime-melee-damage', title: 'Nikana Prime: melee damage', category: 'melee', objective: 'burst_dps', difficulty: 2, equip: { weapon: 'nikana-prime' }, slots: MODS, pool: plainMods,
    summary: 'Melee mods ranked by calculated damage per second, without combo multipliers.', when: 'General melee use with light attacks.', avoid: 'Heavy-attack builds: combo and stance multipliers are not modelled.', adapt: 'Add stance and combo mods by hand once the damage mods are in.' },
  { game: 'elden-ring', slug: 'uchigatana-blood-level-125', title: 'Uchigatana, Blood: level 125', category: 'bleed', objective: 'bleed', difficulty: 2, equip: { weapon: 'uchigatana' }, allocate: true,
    inputs: { class: 'Samurai', vigor: 50, mind: 15, endurance: 25, str: 12, dex: 30, int: 9, fai: 8, arc: 55, affinity: 'Blood', upgrade: 25 }, limits: [{ metric: 'ar_total', min: 450 }],
    summary: 'Points placed for the most hemorrhage build-up while keeping at least 450 attack rating.', when: 'Enemies that can bleed.', avoid: 'Enemies immune to hemorrhage, where a Keen affinity does more.', adapt: 'Below level 125, take points out of vigor last.' },
  { game: 'elden-ring', slug: 'moonveil-level-125', title: 'Moonveil: level 125', category: 'intelligence', objective: 'ar_total', difficulty: 2, equip: { weapon: 'moonveil' }, allocate: true,
    inputs: { class: 'Astrologer', vigor: 40, mind: 25, endurance: 20, str: 12, dex: 30, int: 63, fai: 7, arc: 9, upgrade: 10 }, summary: 'Attribute split that gives Moonveil its highest attack rating at this level.', when: 'Mixed melee and sorcery play.', avoid: 'Targets that resist magic.', adapt: 'If you mainly cast, move Dexterity into Intelligence: spells scale with your staff, not with this number.' },
  { game: 'elden-ring', slug: 'greatsword-heavy-two-handed', title: 'Greatsword, Heavy: two-handed', category: 'strength', objective: 'ar_total', difficulty: 1, equip: { weapon: 'greatsword' }, allocate: true,
    inputs: { class: 'Hero', vigor: 50, mind: 10, endurance: 35, str: 60, dex: 12, int: 7, fai: 8, arc: 11, affinity: 'Heavy', upgrade: 25, two_handing: true }, summary: 'Two-handing multiplies Strength by 1.5, so points stop paying off sooner than on paper.', when: 'Slow, heavy hits with both hands.', avoid: 'One-handed use with a shield: the split changes.', adapt: 'Turn off two-handing in the simulator to see the one-handed split.' },
  { game: 'monster-hunter-world', slug: 'great-sword-weak-point', title: 'Great Sword: weak-point raw', category: 'great-sword', objective: 'efr', difficulty: 4, equip: {}, slots: ['weapon', ...ARMOUR, ...range('deco-', 12)], pool: mhPool('Great Sword', /Master/, 12), inputs: { weak_point: true, motion_value: 218, hitzone_raw: 60 },
    summary: 'Master rank set searched for effective raw while hitting weak points.', when: 'Monsters whose weak point you can reach reliably.', avoid: 'Fights where you mostly hit hard parts.', adapt: 'Swap decorations you do not own: the optimizer accepts a list of what you have.' },
  { game: 'monster-hunter-world', slug: 'dual-blades-element', title: 'Dual Blades: fire element', category: 'dual-blades', objective: 'element', difficulty: 3, equip: {}, slots: ['weapon', ...ARMOUR, ...range('deco-', 12)], pool: (i) => mhPool('Dual Blades', /Master/, 12)(i) && (i.kind !== 'weapon' || !!i.stats.element_fire),
    summary: 'Fire damage per hit for a weapon that lands many small hits.', when: 'Monsters weak to fire.', avoid: 'Monsters that resist fire. Build one set per element.', adapt: 'Repeat the search with a weapon of another element.' },
  { game: 'monster-hunter-wilds', slug: 'great-sword-weak-point', title: 'Great Sword: weak-point raw', category: 'great-sword', objective: 'efr', difficulty: 4, equip: {}, slots: ['weapon', ...ARMOUR, ...range('weapon-deco-', 3), ...range('armor-deco-', 10)], pool: mhPool('Great Sword', /High/, 12), inputs: { weak_point: true, motion_value: 160, hitzone_raw: 60 },
    summary: 'High rank set searched for effective raw while hitting weak points.', when: 'Monsters whose weak point you can reach reliably.', avoid: 'Fights where you mostly hit hard parts.', adapt: 'Turn on wounds in the simulator to see how much more affinity you get.' },
  { game: 'monster-hunter-wilds', slug: 'bow-always-on-raw', title: 'Bow: raw without conditions', category: 'bow', objective: 'efr', difficulty: 2, equip: {}, slots: ['weapon', ...ARMOUR, ...range('weapon-deco-', 3), ...range('armor-deco-', 10)], pool: mhPool('Bow', /High/, 12),
    summary: 'Counts only skills that are always active, so the number does not depend on play.', when: 'Learning a weapon, or judging a set without best-case assumptions.', avoid: 'Elemental bow play: this search ignores element.', adapt: 'Turn on conditional skills to see the ceiling.' },
  { game: 'genshin-impact', slug: 'hu-tao-charged-attack', title: 'Hu Tao: charged attack', category: 'main-dps', objective: 'average', difficulty: 3, equip: { character: 'hu-tao' }, slots: ['weapon', 'set-1', 'set-2'], inputs: { talent: 'normal-charged-attack-dmg', damage_type: 'element', atk_pct: 0, hp_pct: 46.6, em: 100, crit_rate: 60, crit_dmg: 110, reaction: 'amp15' },
    summary: 'Weapon and 2+2 sets compared on one charged attack with Vaporize.', when: 'Teams that apply Hydro steadily.', avoid: 'Reading this as a full rotation: her skill converts HP to ATK, and that is not modelled.', adapt: 'Four-piece Crimson Witch is worth more than its two-piece bonus shown here. Add it under "Other DMG bonus".' },
  { game: 'genshin-impact', slug: 'ganyu-frostflake-arrow', title: 'Ganyu: Frostflake Arrow', category: 'main-dps', objective: 'average', difficulty: 2, equip: { character: 'ganyu' }, slots: ['weapon', 'set-1', 'set-2'], inputs: { talent: 'normal-frostflake-arrow-dmg', crit_rate: 45, crit_dmg: 80 },
    summary: 'Weapon and 2+2 sets compared on one fully charged arrow.', when: 'Ranged play with time to aim.', avoid: 'Mobile enemies that interrupt charging.', adapt: 'For Melt teams, set the reaction and raise Elemental Mastery.' },
  { game: 'destiny-2', slug: 'warlock-prismatic-grenade-stat', title: 'Warlock, Prismatic: grenade stat', category: 'ability', objective: 'stat_grenade', difficulty: 2, equip: {}, slots: ['aspect-1', 'aspect-2', ...range('fragment-', 5)], inputs: { class: 'Warlock', subclass: 'Prismatic' },
    summary: 'Aspects and fragments that raise the Grenade stat the most. Stats only; no damage claim.', when: 'You want the stat without changing armour.', avoid: 'Judging fragments by stats alone: read their effects first.', adapt: 'Replace any fragment whose effect you need more than its stat.' },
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
  if (hit) bulk({ game: 'genshin-impact', title: `${c.name}: ${group === 'Normal' ? 'attack' : group!.toLowerCase()} damage`, category: 'main-dps', objective: 'average', equip: { character: c.id }, slots: ['weapon', 'set-1', 'set-2'], inputs: { talent: hit.id },
    summary: `Weapon and 2+2 sets compared on "${hit.label}". Weapon passives are not counted.`, when: 'Comparing base stats and simple set bonuses for this hit.' })
}

for (const [game, rank] of [['monster-hunter-world', /Master/], ['monster-hunter-wilds', /High/]] as const) {
  const slots = ['weapon', ...ARMOUR, ...(game === 'monster-hunter-world' ? range('deco-', 12) : [...range('weapon-deco-', 3), ...range('armor-deco-', 10)])]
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
    summary: `Aspects and fragments that raise the ${stat} stat the most. Stats only; no damage claim.`, when: 'You want the stat without changing armour.' })

const builds: Record<string, unknown>[] = [], cache = new Map<string, GameDataset>(), skipped: string[] = []
for (const s of [...SPECS.filter((x) => x.bulk), ...SPECS.filter((x) => !x.bulk)]) {
  if (builds.some((b) => b.game === s.game && b.slug === s.slug)) continue
  const d = cache.get(s.game) ?? load(s.game), adapter = getAdapter(s.game)! as GameAdapter
  cache.set(s.game, d)
  const index = indexItems(d.items)
  for (const id of Object.values(s.equip)) if (!index.has(id)) throw new Error(`${s.slug}: ${id} is not in the data`)
  const base = defaultConfig(adapter), start: BuildConfig = { slots: { ...base.slots, ...s.equip }, inputs: { ...base.inputs, ...s.inputs } }
  const items = s.pool ? d.items.filter((i) => s.pool!(i) || Object.values(s.equip).includes(i.id)) : d.items
  const needsWeapon = !!s.slots?.includes('weapon') && !start.slots.weapon
  if (needsWeapon && s.bulk && !items.some((i) => i.kind === 'weapon')) { skipped.push(`${s.game}/${s.slug}`); continue }
  if (needsWeapon) start.slots.weapon = items.filter((i) => i.kind === 'weapon' && (!adapter.accepts || adapter.accepts({ config: start, equipped: { character: index.get(start.slots.character ?? '')! }, aux: d.aux }, adapter.slots[0]!, i))).sort((a, b) => (b.stats.raw ?? b.stats.base_atk ?? 0) - (a.stats.raw ?? a.stats.base_atk ?? 0))[0]!.id
  const t = Date.now(), r = optimize(adapter, start, items, d.aux, { objective: s.objective, slots: s.slots ?? [], allocate: s.allocate, limits: s.limits, maxEvaluations: 80_000 })
  // Drop anything that adds nothing: an item is only recommended if removing it costs something.
  if (s.slots) for (const c of contributions(adapter, r.config, index, d.aux, s.objective)) if (c.loss <= 1e-9 && s.slots.includes(c.slot)) {
    const next = { ...r.config, slots: { ...r.config.slots, [c.slot]: null } }
    const e = evaluate(adapter, next, items, d.aux)
    if (!e.issues.some((i) => i.level === 'error') && Math.abs((e.result.metrics[s.objective] ?? 0) - r.score!) < 1e-9) r.config = next
  }
  const { issues, result } = evaluate(adapter, r.config, d.items, d.aux)
  const error = issues.find((i) => i.level === 'error')
  if (s.bulk && (error || !r.score || !r.feasible)) { skipped.push(`${s.game}/${s.slug}`); continue }
  if (error || r.score == null || !r.feasible) throw new Error(`${s.slug}: ${error?.message ?? 'no score'}`)
  const metric = adapter.metrics.find((m) => m.id === s.objective)!
  const names = Object.entries(r.config.slots).filter(([, v]) => v).map(([, v]) => index.get(v!)!.name)
  builds.push({ game: s.game, slug: s.slug, title: s.title, category: s.category, difficulty: s.difficulty, summary: s.summary, config: r.config, metrics: result.metrics,
    guide: `## When to use it\n${s.when}\n\n## When to avoid it\n${s.avoid}\n\n## Adapting it\n${s.adapt}`,
    method: { dataset: d.version, adapter: adapter.adapterVersion, objective: s.objective, exhaustive: r.exhaustive, evaluations: r.evaluations, steps: [s.pool ? 'The search was limited to part of the item list; see the summary.' : 'All items in the dataset were candidates.', 'Items that did not change the result were removed.'] } })
  if (!s.bulk) console.log(`${s.game}/${s.slug}: ${metric.label} ${formatValue(r.initialScore, metric.format)} -> ${formatValue(r.score, metric.format)} | ${r.evaluations} evals ${Date.now() - t}ms${r.exhaustive ? ' exhaustive' : ''} | ${names.join(', ')}`)
}
writeFileSync('data/builds.json', JSON.stringify(builds))
console.log(`${builds.length} builds, ${skipped.length} skipped: ${skipped.join(', ').slice(0, 1500)}`)

/* ---------- guides ---------- */
const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const er = cache.get('elden-ring')!, graph = (er.aux.graphs as Record<string, Parameters<typeof growth>[0]>)['0']!
const softcaps = [10, 20, 40, 60, 80, 99].map((v) => `- ${v}: ${pct(growth(graph, v))} of the weapon's scaling, ${pct((growth(graph, v) - growth(graph, v - 5)) / 5)} per point over the last five points`)
const wfa = getAdapter('warframe')!, wf = cache.get('warframe')!, wfIndex = indexItems(wf.items)
const soma = builds.find((b) => b.slug === 'soma-prime-starter-mods') as unknown as { config: BuildConfig }
const order: string[] = []
{ // Greedy order: at each step, add the mod that helps most right now.
  let c: BuildConfig = { ...soma.config, slots: { ...soma.config.slots, ...Object.fromEntries(MODS.map((m) => [m, null])) } }
  const left = MODS.map((m) => soma.config.slots[m]).filter((x): x is string => !!x)
  let now = evaluate(wfa, c, wf.items, wf.aux).result.metrics.sustained_dps!
  for (const slot of MODS.slice(0, left.length)) {
    const best = left.map((id) => { const n = { ...c, slots: { ...c.slots, [slot]: id } }; return { id, n, v: evaluate(wfa, n, wf.items, wf.aux).result.metrics.sustained_dps! } }).sort((a, b) => b.v - a.v)[0]!
    order.push(`- ${wfIndex.get(best.id)!.name}: +${pct(best.v / now - 1)} over the previous step, reaching ${formatValue(best.v)} sustained DPS`)
    c = best.n; now = best.v; left.splice(left.indexOf(best.id), 1)
  }
}
const crit = (a: number, b = 0.25) => 1 + a * b
const guides = [
  { game: 'elden-ring', slug: 'where-attribute-points-stop-paying', title: 'Where attribute points stop paying off', stage: 'fundamentals', summary: 'The scaling curve most weapons use, read from the game regulation file.',
    body: `Weapon damage has a fixed base plus a part that grows with your attributes. The growing part follows a curve stored in the game files, and that curve is why the community talks about soft caps.\n\n## The curve\nMost physical weapons use curve 0. At each attribute value it unlocks this share of the weapon's scaling:\n\n${softcaps.join('\n')}\n\n## What to do with this\n- Meet the weapon's requirements first. An unmet requirement replaces scaling with a 40% penalty.\n- Upgrade the weapon early. Base attack rises with every level, and scaling multiplies that base.\n- After 60 in your main attribute, compare a second attribute or more vigor before adding points.\n- Two-handing multiplies Strength by 1.5, so 54 Strength already counts as 81.\n\n## Common mistakes\n- Comparing weapons at different upgrade levels.\n- Reading attack rating as damage. Defence, resistances and the attack you use decide the final number.\n- Assuming one curve fits all: elemental and status scaling can use other curves. The simulator uses the right one for each weapon.` },
  { game: 'warframe', slug: 'which-mods-to-rank-first', title: 'Which weapon mods to rank first', stage: 'early', summary: 'An upgrade order for a critical rifle, worked out step by step.',
    body: `Mods of the same kind add together; different kinds multiply. Your first damage mod is therefore huge, and a second one of the same kind is worth less than something new.\n\n## A worked order\nStarting from an unmodded Soma Prime at max-rank mods, adding whichever mod helps most at each step:\n\n${order.join('\n')}\n\n## What to take from it\n- Get base damage and multishot first on almost any weapon.\n- Critical mods only pay off on weapons with a good base critical chance.\n- Element mods multiply the whole base damage, so they stay valuable late.\n\n## Requirements\nMax-rank mods cost Endo and Credits, and eight large mods need an Orokin Catalyst and polarised slots. Check the mod drain figure in the simulator before you invest.\n\n## Common mistakes\n- Stacking two mods that raise the same stat.\n- Ignoring reload: compare sustained DPS, not only burst.` },
  { game: 'monster-hunter-wilds', slug: 'attack-or-affinity', title: 'Attack or affinity: how to compare them', stage: 'fundamentals', summary: 'Turning attack, affinity and Critical Boost into one number.',
    body: `Attack skills add to raw. Affinity is a chance for a hit to deal 25% more. To compare them, turn both into effective raw.\n\n## The rule\n- Average gain from affinity is affinity × critical bonus.\n- At 50% affinity the average hit is ×${crit(0.5).toFixed(3)}. At 100% it is ×${crit(1).toFixed(2)}.\n- With Critical Boost 5 the bonus is 40%, so 100% affinity becomes ×${crit(1, 0.4).toFixed(2)}.\n\n## Break-even\nOn a weapon with 210 raw, attack +9 is worth ${pct(9 / 210)}. At a 25% critical bonus you need ${pct(9 / 210 / 0.25)} affinity to match it.\n\n## Order of investment\n- Sharpness first. White multiplies raw by 1.32 and blue by 1.2, a ${pct(1.32 / 1.2 - 1)} difference.\n- Then affinity you always have, then affinity that needs a weak point.\n- Critical Boost last: it does nothing without affinity.\n\n## Common mistakes\n- Counting conditional skills as permanent. The simulator keeps them off until you turn them on.\n- Going over 100% affinity. The excess is lost.` },
  { game: 'genshin-impact', slug: 'balancing-crit-rate-and-crit-dmg', title: 'Balancing CRIT Rate and CRIT DMG', stage: 'mid', summary: 'Why 1:2 is the usual target, and when it is not.',
    body: `Average damage is multiplied by 1 + CRIT Rate × CRIT DMG. Artifact rolls give twice as much CRIT DMG as CRIT Rate, so the product peaks when CRIT DMG is about twice CRIT Rate.\n\n## Examples\n- 50% and 100%: ×${(1 + 0.5 * 1).toFixed(2)}\n- 70% and 140%: ×${(1 + 0.7 * 1.4).toFixed(2)}\n- 30% and 180%: ×${(1 + 0.3 * 1.8).toFixed(2)}, although the same rolls could have given 60% and 120%: ×${(1 + 0.6 * 1.2).toFixed(2)}\n\n## When to break the rule\n- Your character or set grants CRIT Rate in combat. Count it before you balance.\n- You are near 100% CRIT Rate. Anything above is lost.\n- You use Vaporize or Melt often: some Elemental Mastery can beat more CRIT.\n\n## Order of investment\n- Level the weapon and the talents you use before farming for perfect artifacts.\n- Get the right main stats before looking at substats.` },
]
writeFileSync('data/guides.json', JSON.stringify(guides, null, 1))
console.log(order.join('\n'), '\n', softcaps.join('\n'))

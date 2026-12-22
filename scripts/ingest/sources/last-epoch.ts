import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'Musholic/LastEpochPlanner', url = `https://github.com/${REPO}`
interface Skill { name: string; skillTypeTags: number; castTime: number; baseFlags: Record<string, boolean>; stats: Record<string, number>; baseMods?: string[]; treeId?: string; minionList?: string[] }
interface Base { type: string; baseTypeID: number; subTypeID: number; implicits: string[]; weapon?: { AttackRateBase: number } }
interface Unique { name: string; baseTypeID: number; subTypeID: number; req: { level?: number }; mods: string[] }
type Class = { name: string; skills: { treeId: string }[] } & Record<string, number>
export type Mod = [kind: string, words: string[], value: number]

const KIND: Record<string, string> = { Helmet: 'head', 'Body Armor': 'body', Belt: 'belt', Boots: 'boots', Gloves: 'gloves', Amulet: 'amulet', Ring: 'ring', Relic: 'relic', Shield: 'offhand', 'Off-Hand Catalyst': 'offhand', Quiver: 'offhand' }
const TYPES = ['physical', 'lightning', 'cold', 'fire', 'void', 'necrotic', 'poison'], WORDS = new Set([...TYPES, 'elemental', 'spell', 'melee', 'throwing', 'bow', 'minion', 'totem', 'curse'])
/** The bits of `skillTypeTags`, in order. */
const TAGS = [...TYPES, 'elemental', 'spell', 'melee', 'throwing', 'bow', 'dot', 'minion', 'totem']
const ATTRIBUTES = ['strength', 'dexterity', 'intelligence', 'attunement', 'vitality']
const FLAT: Record<string, string> = { health: 'health', mana: 'mana', armor: 'armor', 'dodge rating': 'dodge', 'ward per second': 'ward', 'health regen': 'health_regen', endurance: 'endurance', 'block chance': 'block', 'block effectiveness': 'block_effectiveness' }

/** Reads one line. A range counts as its middle. A line with a condition, or with a word this does not know, gives null. */
export function readMod(line: string): Mod | null {
  const text = line.replace(/\{[^}]*\}/g, '').replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a: string, b: string) => String((Number(a) + Number(b)) / 2)).trim(), m = /^([+-]?)(-?[\d.]+)(%?)\s+(?:to\s+)?(?:(increased|reduced|more|less)\s+)?(.+)$/i.exec(text)
  if (!m) return null
  const value = (m[1] === '-' ? -1 : 1) * Number(m[2]) * (/reduced|less/i.test(m[4] ?? '') ? -1 : 1), percent = !!m[3], how = m[4]?.toLowerCase(), rest = m[5]!.toLowerCase().trim(), more = how === 'more' || how === 'less'
  const words = (s: string) => { const w = s.split(/\s+/).filter(Boolean); return w.every((x) => WORDS.has(x)) ? w : null }
  const read = (end: RegExp, kind: string): Mod | null => { const e = end.exec(rest); if (!e) return null; const w = words(rest.slice(0, e.index)); return w && [kind, w, value] }
  if (ATTRIBUTES.includes(rest) && !how) return [rest, [], value]
  if (rest === 'all attributes' && !how) return ['attributes', [], value]
  if (percent && !how) {
    const resist = /^(?:(\w+) resistance|all resistances)$/.exec(rest)
    if (resist) return !resist[1] || resist[1] === 'elemental' || TYPES.includes(resist[1]) ? ['resistance', resist[1] ? [resist[1]] : [], value] : null
  }
  if (FLAT[rest]) return more ? null : how ? [`${FLAT[rest]}_inc`, [], value] : [FLAT[rest]!, [], value]
  if (/ over time$/.test(rest)) { const w = words(rest.replace(/ ?damage over time$/, '')); return percent && how && !more && w ? ['inc', [...w, 'dot'], value] : null }
  if (more) return percent ? read(/ ?damage$/, 'more') : null
  return (percent ? (how ? read(/ ?damage$/, 'inc') ?? read(/ ?attack speed$/, 'attack_speed') ?? read(/ ?cast speed$/, 'cast_speed') ?? read(/ ?critical strike chance$/, 'crit_inc') : read(/ ?critical strike chance$/, 'crit') ?? read(/ ?critical strike multiplier$/, 'multiplier') ?? read(/ ?penetration$/, 'penetration')) : read(/ ?damage$/, 'flat')) ?? null
}

export async function lastEpoch(): Promise<GameDataset> {
  const json = async <T>(p: string) => JSON.parse(await getText(raw(REPO, 'HEAD', p))) as T
  const [skills, bases, uniques, head, ...trees] = await Promise.all([json<Record<string, Skill>>('src/Data/skills.json'), json<Record<string, Base>>('src/Data/Bases/bases.json'), json<Record<string, Unique>>('src/Data/Uniques/uniques.json'), commit(REPO, 'HEAD'), ...[0, 1, 2, 3, 4].map((i) => json<{ classes: Class[] }>(`src/TreeData/1_4/tree_${i}.json`))])
  const classes = trees.map((t) => t.classes[0]!), base = { sourceUrl: url, tags: [] as string[] }, items: GameItem[] = []
  for (const s of Object.values(skills)) {
    const own = classes.find((c) => c.skills.some((x) => x.treeId === s.treeId))
    if (!s.treeId || !own) continue
    const damage = Object.fromEntries(Object.entries(s.stats).flatMap(([k, v]) => { const m = /_base_(\w+)_damage$/.exec(k); return m && TYPES.includes(m[1]!) ? [[m[1]!, v]] : [] })), tags = TAGS.filter((_, i) => s.skillTypeTags & (1 << i)), start = { strength: own.baseStr, dexterity: own.baseDex, intelligence: own.baseInt, attunement: own.baseAtt, vitality: own.baseVit }
    const per = (s.baseMods ?? []).flatMap((line) => { const m = /^(.+?) per player (\w+)$/.exec(line), mod = m && readMod(m[1]!), a = m?.[2]!.toLowerCase(); return mod && ATTRIBUTES.includes(a!) ? [[a, mod]] : [] })
    items.push({ ...base, id: slugify(s.name), kind: 'skill', name: clean(s.name, 80), type: own.name, tags: tags.map((t) => t[0]!.toUpperCase() + t.slice(1)), stats: { cast_time: Math.round(s.castTime * 1000) / 1000, ...(s.stats.cooldown && { cooldown: Math.round(s.stats.cooldown * 10) / 10 }), ...(s.stats.damageEffectiveness && { effectiveness: s.stats.damageEffectiveness * 100 }), ...(s.stats.critChance != null && { crit_chance: s.stats.critChance }) },
      effects: [...Object.entries(damage).map(([t, v]) => `${v} base ${t} damage`), ...(s.baseMods ?? []).map((l) => clean(l, 200)), ...(s.minionList ? ['Fights through minions'] : [])],
      data: { start, tags: s.minionList || s.baseFlags.minion ? [...tags, 'minion'] : tags, damage, per, cast: s.castTime, ...(s.stats.cooldown && { cooldown: s.stats.cooldown }), ...(s.stats.damage_interval && { interval: s.stats.damage_interval / 1000 }), eff: s.stats.damageEffectiveness ?? 1, crit: s.stats.critChance ?? 0, noCrit: !!s.stats.no_critical_strike_multiplier } })
  }
  const byType = new Map(Object.entries(bases).map(([name, b]) => [`${b.baseTypeID}:${b.subTypeID}`, { name, ...b }]))
  for (const u of Object.values(uniques)) {
    const b = byType.get(`${u.baseTypeID}:${u.subTypeID}`), kind = b && (KIND[b.type] ?? (b.weapon ? 'weapon' : null))
    if (!kind) continue
    const lines = [...b.implicits, ...u.mods].map((l) => clean(l.replace(/\{[^}]*\}/g, ''), 300)), mods = [...b.implicits, ...u.mods].flatMap((l) => { const m = readMod(l); return m ? [m] : [] })
    items.push({ ...base, id: slugify(u.name), kind, name: clean(u.name, 80), type: b.type, tags: [clean(b.name, 60)], stats: { ...(u.req.level && { level: u.req.level }), ...(b.weapon && { attack_rate: Math.round(b.weapon.AttackRateBase * 100) / 100 }) }, effects: lines, data: { mods, ...(b.weapon && { rate: b.weapon.AttackRateBase }), ...(kind === 'weapon' && (b.type.startsWith('Two-Handed')) && { both: true }), unique: slugify(u.name) } })
  }
  return { game: 'last-epoch', version: `Game version 1.4, planner of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'le-planner', name: 'Last Epoch Planner', url, type: 'public_dataset', licence: 'MIT (code and files); game data © Eleventh Hour Games', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'A fork of Path of Building with data taken from the game. Skill trees, passives and affixes are in it but are not used here.' }] }
}

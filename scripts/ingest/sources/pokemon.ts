import type { GameDataset, GameItem } from '../../../src/core/types'
import { GENERATIONS } from '../../../src/games/pokemon-generations'
import { getText } from '../http'
import { constants, type Literal } from '../js'
import { clean, commit, raw, today } from '../util'

const REPO = 'smogon/pokemon-showdown', url = `https://github.com/${REPO}`
type Table = Record<string, Record<string, Literal>>
/** Later data with the changes of every mod down to the wanted generation applied, as the source does. */
async function table(file: string, name: string, gen: number): Promise<Table> {
  const read = async (path: string) => { try { return (constants(await getText(raw(REPO, 'master', path)))[name] ?? {}) as unknown as Table } catch (e) { if (/^404/.test((e as Error).message)) return {}; throw e } }
  let out = await read(`data/${file}.ts`)
  for (let g = 8; g >= gen; g--) for (const [k, v] of Object.entries(await read(`data/mods/gen${g}/${file}.ts`))) out = { ...out, [k]: v.inherit ? { ...out[k], ...v } : v }
  return out
}
/** Moves whose printed power is not what a turn of use gives. */
const UNFAIR = new Set(['focuspunch', 'futuresight', 'doomdesire', 'dreameater', 'lastresort', 'synchronoise', 'snore', 'steelbeam', 'mindblown', 'chloroblast', 'belch', 'explosion', 'selfdestruct', 'mistyexplosion', 'finalgambit', 'fling', 'naturalgift', 'spitup', 'burnup', 'doubleshock', 'fakeout', 'firstimpression'])
const PHYSICAL = new Set(['Normal', 'Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel'])

async function game(gen: number): Promise<GameDataset> {
  const { slug, last } = GENERATIONS[gen - 1]!
  const [dex, moves, chart, learnText, head] = await Promise.all([table('pokedex', 'Pokedex', gen), table('moves', 'Moves', gen), table('typechart', 'TypeChart', gen), getText(raw(REPO, 'master', gen <= 2 ? 'data/mods/gen2/learnsets.ts' : 'data/learnsets.ts')), commit(REPO, 'master')])
  const learn = constants(learnText).Learnsets as unknown as Record<string, { learnset?: Record<string, string[]> }>
  const exists = new Map(Object.values(dex).map((s) => [String(s.name), Number(s.num)]))
  const types = Object.entries(chart).filter(([k, v]) => k !== 'stellar' && !v.isNonstandard).map(([k, v]) => ({ name: k[0]!.toUpperCase() + k.slice(1), taken: v.damageTaken as Record<string, number> }))
  const usable = (id: string) => { const m = moves[id], flags = (m?.flags ?? {}) as Record<string, number>; return !!m && Number(m.basePower) > 1 && m.category !== 'Status' && !m.isZ && !m.isMax && m.isNonstandard !== 'CAP' && !flags.recharge && !flags.charge && !m.selfdestruct && !UNFAIR.has(id) && types.some((t) => t.name === m.type) }
  const items: GameItem[] = [], used = new Set<string>()
  for (const [id, s] of Object.entries(dex)) {
    const num = Number(s.num)
    if (num < 1 || num > last || s.baseSpecies || s.forme || (s.isNonstandard && s.isNonstandard !== 'Past' && s.isNonstandard !== 'Unobtainable') || ((s.evos ?? []) as string[]).some((e) => (exists.get(e) ?? Infinity) <= last)) continue
    const known = Object.entries(learn[id]?.learnset ?? {}).filter(([m, codes]) => codes.some((c) => c.startsWith(String(gen))) && usable(m)).map(([m]) => m)
    if (!known.length) continue
    for (const m of known) used.add(m)
    const base = s.baseStats as Record<string, number>, own = s.types as string[]
    items.push({ id, kind: 'pokemon', name: clean(s.name, 40), type: own[0], tags: own, sourceUrl: url, effects: [], stats: { hp: base.hp!, attack: base.atk!, defense: base.def!, special_attack: base.spa!, special_defense: base.spd!, speed: base.spe! }, data: { types: own, moves: known } })
  }
  for (const id of [...used].sort()) {
    const m = moves[id]!, type = String(m.type), accuracy = m.accuracy === true ? 100 : Number(m.accuracy), hits = Array.isArray(m.multihit) ? 3 : Number(m.multihit ?? 1)
    const physical = gen <= 3 ? PHYSICAL.has(type) : m.category === 'Physical'
    items.push({ id, kind: 'move', name: clean(m.name, 40), type, tags: [type, physical ? 'Physical' : 'Special'], sourceUrl: url, effects: [], stats: { power: Number(m.basePower), accuracy }, data: { hits, physical, unique: id } })
  }
  return { game: slug, version: `Generation ${gen} data of Pokémon Showdown, ${head.date}`, generatedAt: new Date().toISOString(), aux: { types: Object.fromEntries(types.map((t) => [t.name, t.taken])) }, items,
    sources: [{ id: 'showdown', name: 'Pokémon Showdown data', url, type: 'public_dataset', licence: 'MIT (repository). Pokémon © Nintendo, Creatures and GAME FREAK', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: 'Species statistics, moves, type chart and learnsets used by the battle simulator. Where one generation has several games, the simulator has one set of values.' }] }
}
export const pokemonSources = Object.fromEntries(GENERATIONS.map((g) => [g.slug, () => game(g.gen)]))

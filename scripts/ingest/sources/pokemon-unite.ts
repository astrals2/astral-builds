import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'pvpoke/pvpoke-unite', url = `https://github.com/${REPO}`
interface Move { moveId: string; category: string; cooldown?: number; level?: number; upgrade?: number; style?: string }
interface Pokemon { pokemonId: string; role: string; type: string; style: string; difficulty: string; stats: Record<string, number>[]; moves: { basic: Move; slot1: Move[]; slot2: Move[]; unite: Move; passive: Move } }
interface Held { itemId: string; values: number[]; stat: string; type: string; maxStacks?: number; boosts: { stat: string; type?: string; values: number[] }[] }
const STATS = ['hp', 'atk', 'def', 'sp_atk', 'sp_def', 'speed'], title = (s: string) => s.replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase())

/** Numbers from the PvPoke project, last changed in October 2021. Held items are read at level 30. */
export async function pokemonUnite(): Promise<GameDataset> {
  const json = <T>(p: string) => getJson<T>(raw(REPO, 'HEAD', `src/${p}`))
  const [pokemon, held, battle, text, itemText, head] = await Promise.all([json<Pokemon[]>('data/gamemaster/pokemon.json'), json<Held[]>('data/gamemaster/heldItems.json'), json<{ itemId: string; cooldown: number }[]>('data/gamemaster/battleItems.json'), json<Record<string, string>>('lang/en/pokemon-strings.json'), json<Record<string, string>>('lang/en/item-strings.json'), commit(REPO, 'HEAD')])
  const base = { sourceUrl: url, tags: [] as string[], stats: {} }, items: GameItem[] = [], say = (t: Record<string, string>, id: string) => (t[id] ? [clean(t[id], 400)] : [])
  for (const p of pokemon) {
    const id = slugify(p.pokemonId), name = clean(text[p.pokemonId] ?? title(p.pokemonId), 60), last = p.stats.at(-1)!
    items.push({ ...base, id, kind: 'pokemon', name, type: title(p.role), tags: [title(p.style), title(p.type), title(p.difficulty)], stats: Object.fromEntries(STATS.map((s) => [s, last[s]!])), effects: [...say(text, `${p.moves.passive.moveId}_description`).map((x) => `${text[p.moves.passive.moveId]}: ${x}`), ...say(text, `${p.moves.basic.moveId}_description`).map((x) => `Basic attack: ${x}`), ...say(text, `${p.moves.unite.moveId}_description`).map((x) => `Unite Move, ${text[p.moves.unite.moveId]}: ${x}`)], data: { style: p.style, levels: p.stats.map((s) => STATS.map((k) => s[k]!)) } })
    for (const [kind, list] of [['first-move', p.moves.slot1], ['second-move', p.moves.slot2]] as const) for (const m of list) if (m.level! > 3 || m.upgrade) items.push({ ...base, id: `${id}-${slugify(m.moveId)}`, kind, name: clean(text[m.moveId] ?? title(m.moveId), 60), type: name, tags: [title(m.category)], stats: { ...(m.cooldown && { cooldown: m.cooldown }), ...(m.level && { level: m.level }) }, effects: [...say(text, `${m.moveId}_description`), ...(text[`${m.moveId}_upgrade`] ? [`Upgrade at level ${m.upgrade}: ${clean(text[`${m.moveId}_upgrade`], 300)}`] : [])], data: { classes: [id], cooldown: m.cooldown ?? null, category: m.category } })
  }
  for (const h of held) {
    if (h.itemId === 'none') continue
    const value = h.values.at(-1)!, flat: Record<string, number> = {}, perGoal: Record<string, number> = {}, percent: Record<string, number> = {}
    for (const b of h.boosts) flat[b.stat] = (flat[b.stat] ?? 0) + b.values.at(-1)!
    if (STATS.includes(h.stat)) (h.maxStacks ? perGoal : h.type === 'percent' ? percent : flat)[h.stat] = value
    items.push({ ...base, id: slugify(h.itemId), kind: 'held-item', name: clean(itemText[h.itemId] ?? title(h.itemId), 60), stats: flat, effects: say(itemText, `${h.itemId}_description`).map((x) => x.replace('%1$d', `${value}${h.type === 'percent' ? '%' : ''}`)), data: { flat, perGoal, percent, unique: h.itemId } })
  }
  for (const b of battle) if (b.itemId !== 'none') items.push({ ...base, id: slugify(b.itemId), kind: 'battle-item', name: clean(itemText[b.itemId] ?? title(b.itemId), 60), stats: { cooldown: b.cooldown }, effects: say(itemText, `${b.itemId}_description`) })
  return { game: 'pokemon-unite', version: `Data of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'pvpoke-unite', name: 'PvPoke UNITE', url, type: 'public_dataset', licence: 'MIT (code and files); game data © The Pokémon Company, TiMi Studio Group', reliability: 'low', publishedAt: head.date, verifiedAt: today(), notes: '25 Pokémon as they were in October 2021. The game has changed many numbers since, and newer Pokémon are missing.' }] }
}

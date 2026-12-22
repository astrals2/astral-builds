import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson, getText } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'wesnoth/wesnoth', url = `https://github.com/${REPO}`
const FACTIONS = ['drakes', 'dunefolk', 'knalgans', 'loyalists', 'northerners', 'rebels', 'undead']

/** The values of the unit a file describes, and its attacks. Animations and variations are skipped. */
export function unitType(text: string) {
  const own: Record<string, string> = {}, attacks: Record<string, string>[] = [], open: string[] = []
  for (const line of text.split('\n')) {
    const tag = /^\s*\[(\/?)\+?(\w+)\]\s*$/.exec(line)
    if (tag) {
      if (tag[1]) open.pop()
      else { open.push(tag[2]!); if (open.join('.') === 'unit_type.attack') attacks.push({}) }
      continue
    }
    const pair = /^\s*(\w+)\s*=\s*(.*?)\s*$/.exec(line), at = open.join('.')
    if (!pair) continue
    const value = pair[2]!.replace(/\s+#.*$/, '').replace(/^_\s*/, '').replace(/^"(.*)"$/, '$1')
    if (at === 'unit_type') own[pair[1]!] = value
    else if (at === 'unit_type.attack') attacks.at(-1)![pair[1]!] = value
  }
  // The Walking Corpse gives movement and hit points as arguments of a macro.
  const corpse = /^\s*\{UNIT_BODY_WALKING_CORPSE_STATS\s+\w+\s+(\d+)\s+(\d+)\}/m.exec(text)
  if (corpse) { own.movement = corpse[1]!; own.hitpoints = corpse[2]! }
  if (!own.id || !own.cost || !own.hitpoints) return null
  const swing = (a: Record<string, string>) => Number(a.damage) * Number(a.number)
  const best = (range: string) => Math.max(0, ...attacks.filter((a) => a.range === range).map(swing))
  return {
    id: own.id, name: clean(own.name ?? own.id, 80), alignment: clean(own.alignment, 20),
    stats: { cost: Number(own.cost), hp: Number(own.hitpoints), movement: Number(own.movement), melee: best('melee'), ranged: best('ranged') },
    effects: attacks.map((a) => clean(`${a.description ?? a.name}: ${a.damage}×${a.number} ${a.type}, ${a.range}${a.specials_list ? ` (${a.specials_list})` : ''}`, 120)),
  }
}

export async function battleForWesnoth(): Promise<GameDataset> {
  const head = await commit(REPO, 'HEAD')
  const tree = await getJson<{ tree: { path: string }[] }>(`https://api.github.com/repos/${REPO}/git/trees/${head.sha}?recursive=1`)
  const files = tree.tree.map((t) => t.path).filter((p) => /^data\/core\/units\/.+\.cfg$/.test(p))
  const units = new Map<string, ReturnType<typeof unitType> & { path: string }>()
  for (const path of files) { const u = unitType(await getText(raw(REPO, head.sha, path))); if (u) units.set(u.id, { ...u, path }) }
  const recruits = new Map<string, string[]>(), factions: GameItem[] = []
  for (const f of FACTIONS) {
    const path = `data/multiplayer/factions/${f}-default.cfg`, text = await getText(raw(REPO, head.sha, path))
    const list = /^\s*recruit=(.+?)\s*$/m.exec(text)?.[1]?.split(',').map((s) => s.trim())
    if (!list) throw new Error(`${path} has no recruit list`)
    for (const id of list) recruits.set(id, [...(recruits.get(id) ?? []), f])
    factions.push({ id: f, kind: 'faction', name: f[0]!.toUpperCase() + f.slice(1), stats: {}, effects: [], tags: [], sourceUrl: `${url}/blob/${head.sha}/${path}` })
  }
  const out = [...recruits].map(([id, classes]): GameItem => {
    const u = units.get(id)
    if (!u) throw new Error(`No unit file for ${id}`)
    return { id: slugify(u.name), kind: 'unit', name: u.name, type: u.alignment, tags: [], stats: u.stats, effects: u.effects, sourceUrl: `${url}/blob/${head.sha}/${u.path}`, data: { classes } }
  })
  return { game: 'battle-for-wesnoth', version: `Wesnoth game files of ${head.date}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds([...factions, ...out]),
    sources: [{ id: 'wesnoth', name: 'Battle for Wesnoth repository', url, type: 'public_dataset', licence: 'GPL-2.0-or-later (repository)', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: `Default era recruit lists and unit files at commit ${head.sha.slice(0, 10)} of the development branch.` }] }
}

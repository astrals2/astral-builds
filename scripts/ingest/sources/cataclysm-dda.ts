import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, commit, raw, slugify, today, uniqueIds } from '../util'

const REPO = 'CleverRaven/Cataclysm-DDA', url = `https://github.com/${REPO}`
type Obj = Record<string, unknown> & { url?: string }

const nameOf = (n: unknown): string => typeof n === 'string' ? n : clean((n as { str?: string; str_sp?: string } | undefined)?.str ?? (n as { str_sp?: string } | undefined)?.str_sp, 80)
const grams = (w: unknown): number | null => {
  const m = /^\s*([\d.]+)\s*(mg|g|kg)\s*$/.exec(String(w ?? ''))
  return m ? Number(m[1]) * (m[2] === 'kg' ? 1000 : m[2] === 'mg' ? 0.001 : 1) : null
}

/** The fields of an object after `copy-from`. A field that is scaled or shifted from its parent is left unknown. */
function resolve(o: Obj, byId: Map<string, Obj>, seen = new Set<Obj>()): Obj {
  const from = o['copy-from']
  if (typeof from !== 'string' || seen.has(o)) return o
  const parent = byId.get(from)
  if (!parent || parent === o) return o
  seen.add(o)
  const out: Obj = { ...resolve(parent, byId, seen), ...o }
  for (const change of ['proportional', 'relative', 'extend', 'delete']) for (const key of Object.keys((o[change] as object | undefined) ?? {})) if (['melee_damage', 'weight', 'techniques', 'weapon_category'].includes(key) && !(key in o)) delete out[key]
  return out
}

/** Martial art styles, and every weapon that at least one of them accepts. */
export function cddaItems(styles: Obj[], objects: Obj[], styleUrl: string): GameItem[] {
  const byId = new Map(objects.flatMap((o) => { const id = o.id ?? o.abstract; return typeof id === 'string' ? [[id, o] as const] : [] }))
  const arts = styles.filter((s) => s.type === 'martial_art' && ((s.weapon_category as string[] | undefined)?.length || (s.weapons as string[] | undefined)?.length))
    .map((s) => ({ id: slugify(nameOf(s.name)), name: nameOf(s.name), description: clean(s.description), categories: (s.weapon_category as string[] | undefined) ?? [], weapons: (s.weapons as string[] | undefined) ?? [] }))
  const weapons = objects.flatMap((own): GameItem[] => {
    if (typeof own.id !== 'string') return []
    const o = resolve(own, byId), damage = o.melee_damage as Record<string, number> | undefined, weight = grams(o.weight)
    const categories = (o.weapon_category as string[] | undefined) ?? [], flags = (o.flags as string[] | undefined) ?? []
    const classes = arts.filter((a) => a.weapons.includes(own.id as string) || a.categories.some((c) => categories.includes(c))).map((a) => a.id)
    if (!classes.length || !damage || weight === null || flags.includes('PSEUDO') || flags.includes('INTEGRATED')) return []
    const name = nameOf(o.name), techniques = (o.techniques as string[] | undefined) ?? []
    return [{ id: slugify(name), kind: 'weapon', name, tags: [], sourceUrl: o.url ?? styleUrl, data: { classes },
      stats: { damage: Object.values(damage).reduce((sum, v) => sum + (Number(v) || 0), 0), weight, techniques: techniques.length },
      effects: [Object.entries(damage).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(', '), ...(o.description ? [clean(typeof o.description === 'string' ? o.description : (o.description as { str?: string }).str)] : [])].filter(Boolean) }]
  })
  const used = new Set(weapons.flatMap((w) => w.data!.classes as string[]))
  return uniqueIds([
    ...arts.filter((a) => used.has(a.id)).map((a): GameItem => ({ id: a.id, kind: 'style', name: a.name, stats: {}, effects: a.description ? [a.description] : [], tags: [], sourceUrl: styleUrl })),
    ...weapons,
  ])
}

export async function cataclysmDda(): Promise<GameDataset> {
  const head = await commit(REPO, 'HEAD')
  const tree = await getJson<{ tree: { path: string }[] }>(`https://api.github.com/repos/${REPO}/git/trees/${head.sha}?recursive=1`)
  const files = tree.tree.map((t) => t.path).filter((p) => /^data\/json\/items\/(melee|tool)\/[^/]+\.json$/.test(p) && !/(fake|pseudo|debug_tools|integrated)\.json$/.test(p))
  const objects: Obj[] = []
  for (const path of files) objects.push(...(await getJson<Obj[]>(raw(REPO, head.sha, path))).filter((o) => o.type === 'ITEM' || o.type === 'TOOL' || o.type === 'GENERIC').map((o) => ({ ...o, url: `${url}/blob/${head.sha}/${path}` })))
  const styles = 'data/json/martialarts.json'
  return { game: 'cataclysm-dda', version: `Cataclysm: DDA game files of ${head.date}`, generatedAt: new Date().toISOString(), aux: {},
    items: cddaItems(await getJson<Obj[]>(raw(REPO, head.sha, styles)), objects, `${url}/blob/${head.sha}/${styles}`),
    sources: [{ id: 'cdda', name: 'Cataclysm: Dark Days Ahead repository', url, type: 'public_dataset', licence: 'CC BY-SA 3.0 (repository)', reliability: 'high', publishedAt: head.date, verifiedAt: today(), notes: `Martial art styles and melee weapons at commit ${head.sha.slice(0, 10)} of the development branch.` }] }
}

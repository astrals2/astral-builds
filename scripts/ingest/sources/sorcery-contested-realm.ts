import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, slugify, today, uniqueIds } from '../util'

const API = 'https://api.sorcerytcg.com/api/cards', POLICY = 'https://sorcerytcg.com/community-use'
/** A core holds every card of its group, so only groups of this size are listed. */
export const CORE = { least: 5, most: 20 }
const ELEMENTS = ['air', 'earth', 'fire', 'water'] as const
type Element = (typeof ELEMENTS)[number]

export interface SorceryCard { name: string; engine: { type: string; cost: number | null; attack: number | null; subtypes: string[] } & Record<Element, number | null> }

const title = (e: string) => e[0]!.toUpperCase() + e.slice(1)
const elements = (c: SorceryCard) => ELEMENTS.filter((e) => (c.engine[e] ?? 0) > 0)
const fits = (list: SorceryCard[]) => list.length >= CORE.least && list.length <= CORE.most

export function sorceryItems(cards: SorceryCard[]): GameItem[] {
  const tribes = new Map<string, SorceryCard[]>()
  // Sites and Avatars are not part of the spellbook.
  for (const c of cards) if (!['Site', 'Avatar'].includes(c.engine.type)) for (const s of c.engine.subtypes) tribes.set(s, [...(tribes.get(s) ?? []), c])
  const groups: [string, SorceryCard[]][] = []
  for (const [name, list] of tribes) {
    if (list.length <= CORE.most) { groups.push([name, list]); continue }
    // Too big for one core: one for each element, of the cards that ask for that element alone.
    for (const e of ELEMENTS) groups.push([`${name} (${title(e)})`, list.filter((c) => elements(c).join() === e)])
  }
  const out: GameItem[] = [], member = new Map<SorceryCard, string[]>()
  for (const [name, list] of groups.filter(([, list]) => fits(list)).sort((a, b) => a[0].localeCompare(b[0]))) {
    const id = slugify(name)
    const need = ELEMENTS.map((e) => [e, Math.max(...list.map((c) => c.engine[e] ?? 0))] as const).filter(([, n]) => n > 0)
    out.push({ id, kind: 'tribe', name: clean(name, 80), stats: {}, effects: need.length ? [`Highest element threshold in this core: ${need.map(([e, n]) => `${title(e)} ${n}`).join(', ')}`] : [], tags: [], sourceUrl: POLICY })
    for (const c of list) member.set(c, [...(member.get(c) ?? []), id])
  }
  for (const [c, classes] of [...member].sort((a, b) => a[0].name.localeCompare(b[0].name))) {
    const { type, cost, attack } = c.engine
    out.push({ id: slugify(c.name), kind: 'card', name: clean(c.name, 120), type: clean(type, 40), stats: { minions: type === 'Minion' ? 1 : 0, ...(cost !== null && { cost }), ...(attack !== null && { attack }) }, effects: [], tags: elements(c).map(title), sourceUrl: POLICY, data: { classes, unique: slugify(c.name) } })
  }
  return uniqueIds(out)
}

export async function sorceryContestedRealm(): Promise<GameDataset> {
  return { game: 'sorcery-contested-realm', version: `Official card list of ${today()}`, generatedAt: new Date().toISOString(), aux: {}, items: sorceryItems(await getJson<SorceryCard[]>(API)),
    sources: [{ id: 'sorcery-api', name: 'Sorcery: Contested Realm card API', url: POLICY, type: 'official_api', licence: "Community Use & Copyright Policy: free, non-commercial fan works, marked unofficial, revocable. © Erik's Curiosa Limited", reliability: 'high', verifiedAt: today(), notes: 'Unofficial fan use. Names, types, elements and numbers only; no card text or images.' }] }
}

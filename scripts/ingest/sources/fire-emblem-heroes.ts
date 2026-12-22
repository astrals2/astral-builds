import type { GameDataset, GameItem } from '../../../src/core/types'
import { getJson } from '../http'
import { clean, slugify, today, uniqueIds } from '../util'

const WIKI = 'https://fireemblemwiki.org', API = `${WIKI}/w/api.php?action=query&format=json&formatversion=2`
/** The site's robots.txt asks for this much time between requests. */
const DELAY = 10_000
/** Template parameter prefix of each slot and the kind it becomes. */
export const SLOTS = [['weapon', 'weapon'], ['special', 'special'], ['passa', 'passive-a'], ['passb', 'passive-b'], ['passc', 'passive-c']] as const
const STATS = { HP: 'hp', atk: 'atk', spd: 'spd', def: 'def', res: 'res', HP_gr: 'hp_growth', atk_gr: 'atk_growth', spd_gr: 'spd_growth', def_gr: 'def_growth', res_gr: 'res_growth' }

const page = (title: string) => `${WIKI}/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`
/** `[[target|shown]]` becomes the shown text. A value that still holds a template is unknown. */
const text = (v: string | undefined) => { const t = clean((v ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/&nbsp;/g, ' '), 80); return /[{}[\]|]/.test(t) ? '' : t }

export function fehItems(pages: string[]): GameItem[] {
  const heroes: GameItem[] = [], skills = new Map<string, GameItem>()
  for (const content of pages) for (const block of content.match(/\{\{CharStats FEH[\s\S]*?\n\}\}/g) ?? []) {
    const f = new Map([...block.matchAll(/^\|\s*([\w#]+)\s*=(.*)$/gm)].map((m) => [m[1]!, m[2]!.trim()]))
    const name = text(f.get('name')), stats = Object.fromEntries(Object.entries(STATS).flatMap(([from, to]) => (/^\d+$/.test(f.get(from) ?? '') ? [[to, Number(f.get(from))]] : [])))
    const kit = SLOTS.flatMap(([prefix, kind]) => {
      const last = [...f.keys()].filter((k) => new RegExp(`^${prefix}\\d+$`).test(k) && text(f.get(k))).sort((a, b) => Number(a.slice(prefix.length)) - Number(b.slice(prefix.length))).at(-1)
      return last ? [{ kind, name: text(f.get(last)) }] : []
    })
    // A hero without all five base stats or without any skill cannot make a build.
    if (!name || !kit.length || Object.values(STATS).slice(0, 5).some((s) => !(s in stats))) continue
    const sourceUrl = page(`${name.split(':')[0]}/Heroes`), id = slugify(name)
    if (heroes.some((h) => h.id === id)) continue
    // The pages spell movement types in more than one way. One that is not stated stays unknown.
    const written = text(f.get('unittype')).toLowerCase(), move = written.startsWith('armor') ? 'Armored' : ['Infantry', 'Cavalry', 'Flying'].find((m) => m.toLowerCase() === written)
    heroes.push({ id, kind: 'hero', name, type: move, stats, effects: [], tags: [text(f.get('wpntype')), move ?? ''].filter(Boolean), sourceUrl, data: { version: text(f.get('version')) } })
    for (const s of kit) {
      const key = `${s.kind}:${s.name}`, skill = skills.get(key) ?? { id: `${s.kind}-${slugify(s.name)}`, kind: s.kind, name: s.name, stats: {}, effects: [], tags: [], sourceUrl: page(s.name), data: { classes: [] as string[] } }
      ;(skill.data!.classes as string[]).push(id)
      skills.set(key, skill)
    }
  }
  return uniqueIds([...heroes.sort((a, b) => a.name.localeCompare(b.name)), ...[...skills.values()].sort((a, b) => a.name.localeCompare(b.name))])
}

interface Members { query: { categorymembers: { title: string }[] }; continue?: { cmcontinue: string } }
interface Pages { query: { pages: { revisions?: { slots: { main: { content: string } } }[] }[] }; continue?: unknown }

export async function fireEmblemHeroes(): Promise<GameDataset> {
  const wait = () => new Promise((r) => setTimeout(r, DELAY))
  const titles: string[] = [], contents: string[] = []
  for (let next = ''; ;) {
    const found = await getJson<Members>(`${API}&list=categorymembers&cmtitle=Category:Heroes_stat_pages&cmlimit=500${next && `&cmcontinue=${encodeURIComponent(next)}`}`)
    titles.push(...found.query.categorymembers.map((m) => m.title))
    await wait()
    if (!(next = found.continue?.cmcontinue ?? '')) break
  }
  for (let i = 0; i < titles.length; i += 20) {
    const batch = await getJson<Pages>(`${API}&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(titles.slice(i, i + 20).join('|'))}`)
    // A response that stops early would drop heroes without a sign of it.
    if (batch.continue) throw new Error('The wiki cut a batch of pages short: ask for fewer at a time')
    contents.push(...batch.query.pages.flatMap((p) => p.revisions?.map((r) => r.slots.main.content) ?? []))
    await wait()
  }
  const items = fehItems(contents)
  const newest = items.map((i) => String(i.data?.version ?? '')).filter((v) => /^\d+\.\d+/.test(v)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)
  return { game: 'fire-emblem-heroes', version: `Fire Emblem Wiki of ${today()}${newest ? ` (heroes up to version ${newest})` : ''}`, generatedAt: new Date().toISOString(), aux: {}, items,
    sources: [{ id: 'fireemblemwiki', name: 'Fire Emblem Wiki', url: page('Category:Heroes stat pages'), type: 'community_reference', licence: 'GNU Free Documentation License 1.3 (https://www.gnu.org/licenses/fdl-1.3.html). Fire Emblem © Nintendo / Intelligent Systems', reliability: 'medium', verifiedAt: today(), notes: 'Level 1 stats and growth rates as the hero pages list them. Skill effects and level 40 stats are not included.' }] }
}

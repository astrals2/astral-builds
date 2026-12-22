import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, slugify, today } from '../util'

const SITE = 'https://grayravens.com'
const ENTITIES: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>', nbsp: ' ', '#39': "'", '#039': "'", '#160': ' ' }
/** Tags are stripped first, so a decoded `<` stays text. */
const text = (s: string, max = 300) => clean(s, 5000).replace(/&(#?\w+);/g, (all, e: string) => ENTITIES[e] ?? all).replace(/\s+/g, ' ').trim().slice(0, max)
const list = (panel: string, title: string) => {
  const block = new RegExp(`<div>${title}</div>\\s*</div>\\s*<div class="cb-text">([\\s\\S]*?)(?=<div class="cb-container"|$)`).exec(panel)?.[1] ?? ''
  return [...block.matchAll(/<li>([\s\S]*?)(?=<li>|<\/li>|<ul>)/g)].map((m) => text(m[1]!)).filter(Boolean)
}

export interface PgrBuild { label: string; memories: string[]; usage: string[]; details: string[] }

export function pgrItems(pages: { name: string; html: string; url: string }[]): GameItem[] {
  const items = new Map<string, GameItem>()
  const add = (kind: string, name: string, sourceUrl: string) => {
    const id = `${kind}-${slugify(name)}`
    if (!items.has(id)) items.set(id, { id, kind, name, stats: {}, effects: [], tags: [], sourceUrl })
    return id
  }
  for (const { name, html, url } of pages) {
    const named = (label: string) => text(new RegExp(`Optimal ${label}:\\s*<a [^>]*title="([^"]+)"`).exec(html)?.[1] ?? '', 80)
    const weapon = named('Weapon'), cub = named('CUB')
    const role = text(/<div id="header">Class<\/div>[\s\S]*?<div id="text">([^<]+)</.exec(html)?.[1] ?? '', 40)
    const start = html.indexOf('id="Memory_Builds')
    if (!weapon || !role || start < 0) continue
    const section = html.slice(start, html.indexOf('<h2', start) < 0 ? undefined : html.indexOf('<h2', start))
    // A page with a single build has no tabs.
    const panels = section.includes('<article') ? section.split('<article').slice(1) : [section]
    const builds: PgrBuild[] = [], seen = new Set<string>()
    for (const panel of panels) {
      const table = /<table[^>]*id="build"[\s\S]*?<\/table>/.exec(panel)?.[0] ?? ''
      const cells = new Map([...table.matchAll(/<div class="number">0?([1-6])<\/div>\s*<div class="image">(?:(?!<\/td>)[\s\S])*?title="([^"]+)"/g)].map((m) => [Number(m[1]), text(m[2]!, 80)]))
      if (cells.size !== 6) continue
      const names = [1, 2, 3, 4, 5, 6].map((n) => cells.get(n)!)
      // The same six memories in other positions is the same build.
      const key = [...names].sort().join('|')
      if (seen.has(key)) continue
      seen.add(key)
      const label = text((/id="tabber-([^"]+)"/.exec(panel)?.[1] ?? 'Main_Build').replace(/_/g, ' '), 60)
      builds.push({ label, memories: names.map((n) => add('memory', n, url)), usage: list(panel, 'Usage'), details: list(panel, 'Details') })
    }
    if (!builds.length) continue
    const id = add('frame', name, url)
    Object.assign(items.get(id)!, { type: role, sourceUrl: url, data: { gear: { weapon: add('weapon', weapon, url), ...(cub && { cub: add('cub', cub, url)}) }, builds } })
  }
  return [...items.values()]
}

export async function punishingGrayRaven(): Promise<GameDataset> {
  const index = await getText(`${SITE}/wiki/Characters`)
  const links = new Map([...index.matchAll(/<a href="(\/wiki\/(?!File:|Template:|Special:|Category:)[^"#?]+:_[^"#?]+)" title="([^"]+)"/g)].map((m) => [m[1]!, text(m[2]!, 80)]))
  const pages: { name: string; html: string; url: string }[] = []
  for (const [path, name] of links) pages.push({ name, html: await getText(SITE + path), url: SITE + path })
  return { game: 'punishing-gray-raven', version: `GRAY RAVENS wiki of ${today()}`, generatedAt: new Date().toISOString(), aux: {}, items: pgrItems(pages),
    sources: [{ id: 'grayravens', name: 'GRAY RAVENS wiki', url: `${SITE}/wiki/Characters`, type: 'community_reference', licence: 'CC BY-SA 4.0. Punishing: Gray Raven © Kuro Games', reliability: 'medium', verifiedAt: today(), notes: 'Character pages with a complete recommended memory set and weapon. Global version of the game.' }] }
}

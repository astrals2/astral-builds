import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, slugify, today, uniqueIds } from '../util'

const SITE = 'https://aqwwiki.wikidot.com'
const ENHANCEMENTS: Record<string, string> = { fighter: 'Fighter', thief: 'Thief', hybrid: 'Hybrid', wizard: 'Wizard', healer: 'Healer', lucky: 'Lucky', luck: 'Lucky' }
const ENTITIES: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>', nbsp: ' ', '#39': "'", '#8230': '…', '#8217': '’', '#8212': '—', '#8211': '–', '#8220': '“', '#8221': '”' }
/** Tags are stripped first, so a decoded `<` stays text. */
const text = (s: string, max = 400) => clean(s, 5000).replace(/&(#?\w+);/g, (all, e: string) => ENTITIES[e] ?? all).replace(/\s+/g, ' ').trim().slice(0, max)
const field = (block: string, label: string) => new RegExp(`<strong>${label}:?</strong>:?([\\s\\S]*?)(?=<br />|</p>|$)`).exec(block)?.[1]

export function aqwItems(pages: { html: string; url: string }[]): GameItem[] {
  const classes: GameItem[] = [], enhancements = new Map<string, GameItem>(), seen = new Set<string>()
  for (const { html, url } of pages) {
    const body = html.slice(html.indexOf('id="page-content"'))
    const name = text(/<title>([\s\S]*?) - AQW<\/title>/.exec(html)?.[1] ?? '', 80).replace(/ \(Class\)$/, '')
    const description = text(field(body, 'Description') ?? '', 600)
    // Only a named enhancement counts: "Recommended enhancement: Hybrid." or "Luck or Wizard".
    const advice = /Recommended enhancements?:\s*([^.]+)/i.exec(description)?.[1]?.trim()
    const first = advice?.toLowerCase().match(/\b(fighter|thief|hybrid|wizard|healer|lucky|luck)\b/)?.[1]
    const skills = [...body.matchAll(/<p><strong><span style="text-decoration: underline;">([\s\S]*?)<\/span><\/strong><br \/>([\s\S]*?)<\/p>/g)].flatMap(([, title, block]) => {
      const rank = text(field(block!, 'Rank Needed') ?? '', 10), about = text(field(block!, 'Description') ?? '', 300)
      return about ? [{ name: text(title!, 60), line: `${text(title!, 60)}${rank ? ` (rank ${rank})` : ''}: ${about}` }] : []
    })
    if (!name || !first || skills.length < 2) continue
    // Cosmetic copies of a class share its skills: they would be the same build twice.
    const kit = skills.map((s) => s.name).join('|')
    if (seen.has(kit)) continue
    seen.add(kit)
    const enhancement = ENHANCEMENTS[first]!, enhancementId = `enhancement-${slugify(enhancement)}`
    enhancements.set(enhancementId, { id: enhancementId, kind: 'enhancement', name: enhancement, stats: {}, effects: [], tags: [], sourceUrl: url })
    classes.push({ id: slugify(name), kind: 'class', name, type: enhancement, stats: {}, effects: skills.map((s) => s.line), tags: [], sourceUrl: url,
      data: { gear: { enhancement: enhancementId }, advice: advice!.slice(0, 120), skills: skills.map((s) => s.name) } })
  }
  return uniqueIds([...classes, ...enhancements.values()])
}

export async function adventureQuestWorlds(): Promise<GameDataset> {
  const index = await getText(`${SITE}/classes`)
  const links = [...new Set([...index.matchAll(/href="(\/[a-z0-9-]+-class)"/g)].map((m) => m[1]!))]
  const pages: { html: string; url: string }[] = []
  for (const link of links) pages.push({ html: await getText(SITE + link), url: SITE + link })
  return { game: 'adventurequest-worlds', version: `AQW Wiki of ${today()}`, generatedAt: new Date().toISOString(), aux: {}, items: aqwItems(pages),
    sources: [{ id: 'aqwwiki', name: 'AQW Wiki (Wikidot)', url: `${SITE}/classes`, type: 'community_reference', licence: 'CC BY-SA 3.0. AdventureQuest Worlds © Artix Entertainment', reliability: 'medium', verifiedAt: today(), notes: 'Class pages linked from the first page of the class list whose description names an enhancement.' }] }
}

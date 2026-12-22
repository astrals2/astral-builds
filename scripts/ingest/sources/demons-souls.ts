import type { GameDataset, GameItem } from '../../../src/core/types'
import { getText } from '../http'
import { clean, slugify, today, uniqueIds } from '../util'

const SITE = 'https://demonssouls.wikidot.com'
const WEAPONS = ['swords', 'swords2', 'piercing', 'axe', 'blunt', 'spear', 'bow', 'catalyst']
const ARMOUR = ['head', 'chest', 'arms', 'legs']
const ENTITIES: Record<string, string> = { quot: '"', amp: '&', lt: '<', gt: '>', nbsp: ' ', '#39': "'" }
/** Tags are stripped first, so a decoded `<` stays text. */
const text = (s: string, max = 300) => clean(s.replace(/<br\s*\/?>/gi, ' '), 2000).replace(/&(#?\w+);/g, (all, e: string) => ENTITIES[e] ?? all).replace(/`/g, '’').replace(/\s+/g, ' ').trim().slice(0, max)

export type Row = Record<string, string>
/** The tables of a block: plain HTML, or the script that fills a Google table. Cells are keyed by the lowercased header. */
export function tableRows(html: string): Row[] {
  const columns = [...html.matchAll(/data\.addColumn\(\s*'\w+'\s*,\s*'([^']*)'/g)].map((m) => m[1]!.toLowerCase())
  if (columns.length) {
    const rows: Row[] = []
    for (const m of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/data\.setCell\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(?:'[^']*'|[-\d.]+)\s*,\s*'([^']*)'/g))
      (rows[Number(m[1])] ??= {})[columns[Number(m[2])] ?? m[2]!] = text(m[3]!)
    return rows.filter(Boolean)
  }
  const out: Row[] = []
  let header: string[] = []
  for (const [, row] of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const heads = [...row!.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => text(m[1]!).toLowerCase())
    if (heads.length) { header = heads; continue }
    const cells = [...row!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]!))
    // Some tables mark their header row with plain cells.
    if (!heads.length && cells.some((c) => c.toLowerCase() === 'name')) { header = cells.map((c) => c.toLowerCase()); continue }
    if (cells.length) out.push(Object.fromEntries(cells.map((c, i) => [header[i] ?? String(i), c])))
  }
  return out
}

const cell = (row: Row, pattern: RegExp) => Object.entries(row).find(([k]) => pattern.test(k))?.[1] ?? ''
const numbers = (s: string) => /(\d+(?:\.\d+)?)\*?\s*\/\s*(\d+(?:\.\d+)?)\*?(?:\s*\/\s*(\d+(?:\.\d+)?)\*?)?(?:\s*\/\s*(\d+(?:\.\d+)?))?/.exec(s)?.slice(1).filter((x) => x != null).map(Number)
const num = (s: string) => (/^\d+(\.\d+)?/.test(s) ? parseFloat(s) : null)
const stats = (o: Record<string, number | null>) => Object.fromEntries(Object.entries(o).filter((e): e is [string, number] => !!e[1]))

export function demonsSoulsItem(row: Row, kind: string, type: string, url: string): GameItem | null {
  const name = text(cell(row, /^(name|class)$/), 80), weight = num(cell(row, /^(wt|weight)$/))
  if (!name) return null
  const base = { id: `${slugify(name)}`, kind, name, type, effects: [] as string[], tags: [], sourceUrl: url }
  if (kind === 'class') {
    const s = stats({ vit: num(cell(row, /^vit$/)), int: num(cell(row, /^int$/)), end: num(cell(row, /^end$/)), str: num(cell(row, /^str$/)), dex: num(cell(row, /^dex$/)), magic: num(cell(row, /^magic$/)), faith: num(cell(row, /^faith$/)), luck: num(cell(row, /^luck$/)) })
    return Object.keys(s).length === 8 ? { ...base, id: `class-${base.id}`, stats: s } : null
  }
  if (weight == null) return null
  if (kind === 'weapon' || kind === 'shield') {
    const required = numbers(cell(row, /stats needed/)), note = cell(row, /special/)
    if (required?.length !== 4) return null
    const [str, dex, magic, faith] = required as [number, number, number, number]
    const data = { required: { str, dex, magic, faith } }
    const effects = note ? [note] : []
    if (kind === 'shield') {
      const guard = numbers(cell(row, /damage reduction/))
      return guard?.length === 3 ? { ...base, effects, data, stats: stats({ guard_physical: guard[0]!, guard_magic: guard[1]!, guard_fire: guard[2]!, guard_break: num(cell(row, /guard break/)), weight }) } : null
    }
    const damage = numbers(cell(row, /damage/))
    // Bows and crossbows print physical and magic damage only.
    if (!damage || damage.length < 2) return null
    return { ...base, effects, data: { ...data, ...(/^bow$/i.test(type) && { twoHanded: true }) }, stats: stats({ physical_attack: damage[0]!, magic_attack: damage[1]!, fire_attack: damage[2] ?? null, weight }) }
  }
  const defence = num(cell(row, /^phys/))
  if (defence == null) return null
  const gender = cell(row, /gender/), only = /female/i.test(gender) ? 'female' : /male/i.test(gender) ? 'male' : null
  return { ...base, data: only ? { only } : {}, effects: only ? [`${only === 'male' ? 'Male' : 'Female'} characters only.`] : [], stats: stats({ physical_defence: defence, magic_defence: num(cell(row, /^mag/)), fire_defence: num(cell(row, /^fire/)), bleed: num(cell(row, /^(bld|bleed)/)), poison: num(cell(row, /^(psn|poison)/)), plague: num(cell(row, /^(dis|plague)/)), weight }) }
}

/** Every HTML block of a page, with the heading it sits under. */
export function blocks(html: string): { heading: string; path: string }[] {
  let heading = ''
  return [...html.matchAll(/<h[23][^>]*><span>([\s\S]*?)<\/span><\/h[23]>|<iframe[^>]*?\ssrc="(\/[^"]+\/html\/[^"]+)"/g)].flatMap((m) => {
    if (m[1] != null) { heading = text(m[1].replace(/<sup[\s\S]*?<\/sup>/g, ''), 60); return [] }
    return [{ heading, path: m[2]! }]
  })
}

export async function demonsSouls(): Promise<GameDataset> {
  const items: GameItem[] = [], seen = new Set<string>()
  const pages = [['classes', 'class'], ...WEAPONS.map((p) => [p, 'weapon']), ['shield', 'shield'], ...ARMOUR.map((p) => [p, p])] as [string, string][]
  for (const [page, kind] of pages) {
    const url = `${SITE}/${page}`, html = await getText(url), found = blocks(html)
    let count = 0
    // A page without blocks keeps its tables in the page itself, one under each heading.
    const sections = html.split('<h2').map((part, i) => ({ heading: i ? text(part.slice(part.indexOf('>') + 1, part.indexOf('</h2>')), 60) : '', path: '', part }))
    for (const b of found.length ? found.map((f) => ({ ...f, part: '' })) : sections) {
      const source = b.path ? await getText(SITE + b.path) : b.part
      for (const row of tableRows(source)) {
        const item = demonsSoulsItem(row, kind, b.heading || page, url)
        if (!item || seen.has(`${kind} ${item.name}`)) continue
        seen.add(`${kind} ${item.name}`); items.push(item); count++
      }
    }
    console.log(`${page}: ${count} in ${found.length} blocks`)
  }
  return { game: 'demons-souls', version: `Demon's Souls English Wiki of ${today()}`, generatedAt: new Date().toISOString(), aux: {}, items: uniqueIds(items),
    sources: [{ id: 'dsew', name: "Demon's Souls English Wiki (Wikidot)", url: `${SITE}/weapons`, type: 'community_reference', licence: "CC BY-SA 3.0. Demon's Souls © Sony Interactive Entertainment and FromSoftware", reliability: 'medium', verifiedAt: today(), notes: 'Class, weapon, shield and armour tables of the 2009 PlayStation 3 game. Weapons and shields are listed before upgrades.' }] }
}

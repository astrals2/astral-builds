/** Finds each catalogue game in the Steam store and writes src/assets/steam.ts with those that have both pictures. Run: npx tsx scripts/assets/steam.ts */
import { writeFileSync } from 'node:fs'
import { catalog } from '../../src/games/catalog'

const key = (name: string) => name.normalize('NFD').toLowerCase().replace(/[™®©]/g, '').replace(/[^a-z0-9]/g, '')
const ok = async (url: string) => (await fetch(url, { method: 'HEAD' })).ok
const found: [string, number][] = [], missed: string[] = []
/** Sold under another title, or not returned by the store search. */
const MANUAL: Record<string, number> = { 'lost-ark': 1599340, 'runescape-3': 1343400, 'new-world-aeternum': 1063730, 'throne-and-liberty': 2429640, 'torchlight-infinite': 1974050, 'titan-quest-ii': 1154030, undecember: 1549250, 'wo-long-fallen-dynasty': 1448440, 'lords-of-the-fallen-2023': 1501750, 'remnant-ii': 1282100, 'the-first-descendant': 2074920, 'borderlands-4': 1285190, 'wuthering-waves': 3513350, 'smite-2': 2437170, 'rainbow-six-siege': 359550, 'titan-quest': 475150, 'dark-souls': 570940 }

for (const g of catalog) {
  const r = await fetch(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(g.name)}&l=english&cc=us`)
  // Only an exact name: a near match would put another game's art on the page.
  const hit = MANUAL[g.slug] ? { id: MANUAL[g.slug]! } : r.ok ? ((await r.json()) as { items?: { type: string; name: string; id: number }[] }).items?.find((i) => i.type === 'app' && key(i.name) === key(g.name)) : undefined
  const store = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps'
  if (hit && (await ok(`${store}/${hit.id}/library_600x900.jpg`)) && (await ok(`${store}/${hit.id}/header.jpg`))) found.push([g.slug, hit.id])
  else missed.push(g.slug)
}
writeFileSync('src/assets/steam.ts', `/** Steam application ids, matched by exact name. Written by scripts/assets/steam.ts. */\nexport const STEAM: Record<string, number> = {\n${found.sort().map(([s, id]) => `  '${s}': ${id},`).join('\n')}\n}\n`)
console.log(`${found.length} games with art. Without: ${missed.join(' ')}`)

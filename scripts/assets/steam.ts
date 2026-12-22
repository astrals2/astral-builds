/** Finds each catalogue game in the Steam store and writes src/assets/steam.ts with those that have both pictures. Run: npx tsx scripts/assets/steam.ts */
import { writeFileSync, readdirSync } from 'node:fs'
import { catalog } from '../../src/games/catalog'

const key = (name: string) => name.normalize('NFD').toLowerCase().replace(/[™®©]/g, '').replace(/[^a-z0-9]/g, '')
const ok = async (url: string) => (await fetch(url, { method: 'HEAD' })).ok
const have = new Set(readdirSync('data/games').map((f) => f.replace('.json', '')))
const found: [string, number][] = [], missed: string[] = []

for (const g of catalog.filter((g) => have.has(g.slug))) {
  const r = await fetch(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(g.name)}&l=english&cc=us`)
  // Only an exact name: a near match would put another game's art on the page.
  const hit = r.ok ? ((await r.json()) as { items?: { type: string; name: string; id: number }[] }).items?.find((i) => i.type === 'app' && key(i.name) === key(g.name)) : undefined
  const store = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps'
  if (hit && (await ok(`${store}/${hit.id}/library_600x900.jpg`)) && (await ok(`${store}/${hit.id}/header.jpg`))) found.push([g.slug, hit.id])
  else missed.push(g.slug)
}
writeFileSync('src/assets/steam.ts', `/** Steam application ids, matched by exact name. Written by scripts/assets/steam.ts. */\nexport const STEAM: Record<string, number> = {\n${found.sort().map(([s, id]) => `  '${s}': ${id},`).join('\n')}\n}\n`)
console.log(`${found.length} games with art. Without: ${missed.join(' ')}`)

/** Covers for games the Steam store does not sell, from Twitch's box art. Run after steam.ts: npx tsx scripts/assets/covers.ts */
import { writeFileSync } from 'node:fs'
import { catalog } from '../../src/games/catalog'
import { STEAM } from '../../src/assets/steam'

/** The names Twitch files these under. */
const OTHER: Record<string, string[]> = { ...Object.fromEntries([['red-blue-yellow', 'Red/Blue'], ['gold-silver-crystal', 'Gold/Silver'], ['ruby-sapphire-emerald', 'Ruby/Sapphire'], ['diamond-pearl-platinum', 'Diamond/Pearl'], ['black-white', 'Black/White'], ['x-y', 'X/Y'], ['sun-moon', 'Sun/Moon'], ['sword-shield', 'Sword/Shield'], ['scarlet-violet', 'Scarlet/Violet']].map(([s, n]) => [`pokemon-${s}`, [`Pokémon ${n}`]])),
  'honkai-star-rail': ['Honkai: Star Rail'], 'zenless-zone-zero': ['Zenless Zone Zero'], 'persona-3': ['Shin Megami Tensei: Persona 3'], 'shin-megami-tensei-iii-nocturne': ['Shin Megami Tensei III: Nocturne HD Remaster'],
  'shin-megami-tensei-v': ['Shin Megami Tensei V'], 'dragon-quest-ix': ['Dragon Quest IX: Sentinels of the Starry Skies'], 'unicorn-overlord': ['Unicorn Overlord'], 'world-of-warcraft-classic': ['World of Warcraft Classic', 'World of Warcraft'] }
/** Wikipedia's article picture, for games the two stores above do not carry. */
const ARTICLES: Record<string, string> = { 'pokemon-scarlet-violet': 'Pokémon Scarlet and Violet', 'honkai-star-rail': 'Honkai: Star Rail', 'wuthering-waves': 'Wuthering Waves', 'zenless-zone-zero': 'Zenless Zone Zero', 'sorcery-contested-realm': 'Sorcery: Contested Realm', nethack: 'NetHack', 'dungeon-crawl-stone-soup': 'Linley\'s Dungeon Crawl', 'honor-of-kings': 'Honor of Kings', 'persona-3': 'Persona 3', 'shin-megami-tensei-iii-nocturne': 'Shin Megami Tensei III: Nocturne', 'shin-megami-tensei-v': 'Shin Megami Tensei V', 'unicorn-overlord': 'Unicorn Overlord' }
async function article(title: string) {
  const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '600', pilicense: 'any', redirects: '1', titles: title })
  const r = await fetch(`https://en.wikipedia.org/w/api.php?${q}`, { headers: { 'user-agent': 'AstralBuilds-assets/1.0 (non-commercial fan site)' } })
  return r.ok ? ((await r.json()) as { query: { pages: { thumbnail?: { source: string } }[] } }).query.pages[0]?.thumbnail?.source : undefined
}
/** Roblox experiences have an icon of their own, found by name. */
const ROBLOX = ['blox-fruits', 'deepwoken', 'arcane-odyssey', 'type-soul', 'peroxide', 'jujutsu-infinite', 'grand-piece-online', 'shindo-life', 'anime-vanguards', 'world-zero']
async function experience(name: string) {
  // Renamed to "Vanguards: Embers of Justice"; the place id still leads to it.
  if (name === 'Anime Vanguards') return icon(5578556129)
  const s = (await (await fetch(`https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(name)}&sessionId=1`)).json()) as { searchResults?: { contents: { universeId: number; name: string }[] }[] }
  const plain = (n: string) => n.replace(/\[.*?\]|\(.*?\)/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const hit = s.searchResults?.flatMap((r) => r.contents).find((c) => plain(c.name).includes(plain(name)))
  if (!hit) return undefined
  return icon(hit.universeId)
}
async function icon(universe: number) {
  const t = (await (await fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${universe}&size=512x512&format=Png`)).json()) as { data: { imageUrl?: string }[] }
  return t.data[0]?.imageUrl
}
const found: [string, string][] = [], missed: string[] = []
for (const g of catalog.filter((g) => !STEAM[g.slug])) {
  let url = ''
  for (const name of [...(OTHER[g.slug] ?? []), g.name, ...g.aliases]) {
    const u = `https://static-cdn.jtvnw.net/ttv-boxart/${encodeURIComponent(name)}-600x800.jpg`
    // A missing game redirects to a blank box.
    if ((await fetch(u, { method: 'HEAD', redirect: 'manual' })).status === 200) { url = u; break }
  }
  if (!url && ARTICLES[g.slug]) url = (await article(ARTICLES[g.slug]!)) ?? ''
  if (!url && ROBLOX.includes(g.slug)) url = (await experience(g.name)) ?? ''
  if (url) found.push([g.slug, url]); else missed.push(g.slug)
}
writeFileSync('src/assets/covers.ts', `/** Box art by game. Written by scripts/assets/covers.ts. */\nexport const COVERS: Record<string, string> = {\n${found.sort().map(([s, u]) => `  '${s}': '${u.replace(/'/g, '%27')}',`).join('\n')}\n}\n`)
console.log(`${found.length} covers. Still without: ${missed.join(' ')}`)

/** Covers for games the Steam store does not sell, from Twitch's box art. Run after steam.ts: npx tsx scripts/assets/covers.ts */
import { writeFileSync } from 'node:fs'
import { catalog } from '../../src/games/catalog'
import { STEAM } from '../../src/assets/steam'

/** The names Twitch files these under. */
const OTHER: Record<string, string[]> = { ...Object.fromEntries([['red-blue-yellow', 'Red/Blue'], ['gold-silver-crystal', 'Gold/Silver'], ['ruby-sapphire-emerald', 'Ruby/Sapphire'], ['diamond-pearl-platinum', 'Diamond/Pearl'], ['black-white', 'Black/White'], ['x-y', 'X/Y'], ['sun-moon', 'Sun/Moon'], ['sword-shield', 'Sword/Shield'], ['scarlet-violet', 'Scarlet/Violet']].map(([s, n]) => [`pokemon-${s}`, [`Pokémon ${n}`]])),
  'honkai-star-rail': ['Honkai: Star Rail'], 'zenless-zone-zero': ['Zenless Zone Zero'], 'persona-3': ['Shin Megami Tensei: Persona 3'], 'shin-megami-tensei-iii-nocturne': ['Shin Megami Tensei III: Nocturne HD Remaster'],
  'shin-megami-tensei-v': ['Shin Megami Tensei V'], 'dragon-quest-ix': ['Dragon Quest IX: Sentinels of the Starry Skies'], 'unicorn-overlord': ['Unicorn Overlord'], 'world-of-warcraft-classic': ['World of Warcraft Classic', 'World of Warcraft'] }
const found: [string, string][] = [], missed: string[] = []
for (const g of catalog.filter((g) => !STEAM[g.slug])) {
  let url = ''
  for (const name of [...(OTHER[g.slug] ?? []), g.name, ...g.aliases]) {
    const u = `https://static-cdn.jtvnw.net/ttv-boxart/${encodeURIComponent(name)}-600x800.jpg`
    // A missing game redirects to a blank box.
    if ((await fetch(u, { method: 'HEAD', redirect: 'manual' })).status === 200) { url = u; break }
  }
  if (url) found.push([g.slug, url]); else missed.push(g.slug)
}
writeFileSync('src/assets/covers.ts', `/** Box art by game. Written by scripts/assets/covers.ts. */\nexport const COVERS: Record<string, string> = {\n${found.sort().map(([s, u]) => `  '${s}': '${u.replace(/'/g, '%27')}',`).join('\n')}\n}\n`)
console.log(`${found.length} covers. Still without: ${missed.join(' ')}`)

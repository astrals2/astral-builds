/**
 * Pictures of games and items, served by the publishers' or community picture servers: nothing is copied here.
 * A missing picture is normal: draw a placeholder, never a substitute picture. See docs/ASSETS.md.
 */
import { COVERS } from './covers'
import { STEAM } from './steam'

/** capsule: 2:3 cover. hero: 460x215 header. banner: wide art with no logo, or the header when the store has none. */
export interface GameArt { capsule: string; hero?: string; banner?: string }

const NO_BANNER = new Set<number>([])

const store = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps'
export const gameArt = (slug: string): GameArt | null => {
  if (STEAM[slug]) return { capsule: `${store}/${STEAM[slug]}/library_600x900.jpg`, hero: `${store}/${STEAM[slug]}/header.jpg`, banner: `${store}/${STEAM[slug]}/${NO_BANNER.has(STEAM[slug]) ? 'header' : 'library_hero'}.jpg` }
  return COVERS[slug] ? { capsule: COVERS[slug] } : null
}

/** Item id to image URL. Built by scripts/assets/build.ts. */
export const itemImages = async (slug: string): Promise<Record<string, string>> => {
  if (!/^[a-z0-9-]+$/.test(slug)) return {}
  try { return (await import(`../../data/assets/${slug}.json`)).default } catch { return {} }
}

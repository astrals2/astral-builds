/**
 * Pictures of games and items, served by the publishers' or community picture servers: nothing is copied here.
 * A missing picture is normal: draw a placeholder, never a substitute picture. See docs/ASSETS.md.
 */
import { STEAM } from './steam'

export interface GameArt { capsule: string; hero: string }

const store = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps'
export const gameArt = (slug: string): GameArt | null => (STEAM[slug] ? { capsule: `${store}/${STEAM[slug]}/library_600x900.jpg`, hero: `${store}/${STEAM[slug]}/header.jpg` } : null)

/** Item id to image URL. Built by scripts/assets/build.ts. */
export const itemImages = async (slug: string): Promise<Record<string, string>> => {
  if (!/^[a-z0-9-]+$/.test(slug)) return {}
  try { return (await import(`../../data/assets/${slug}.json`)).default } catch { return {} }
}

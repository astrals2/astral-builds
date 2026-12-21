import type { GameAdapter } from '@/core/types'
import { destiny2 } from './destiny-2'
import { eldenRing } from './elden-ring'
import { genshinImpact } from './genshin-impact'
import { helldivers2 } from './helldivers-2'
import { monsterHunterWilds } from './monster-hunter-wilds'
import { monsterHunterWorld } from './monster-hunter-world'
import { warframe } from './warframe'

/** The only place that lists adapters. Adding a game means adding a line here. */
export const adapters: Record<string, GameAdapter> = Object.fromEntries(
  [eldenRing, monsterHunterWorld, monsterHunterWilds, warframe, genshinImpact, destiny2, helldivers2].map((a) => [a.slug, a]),
)
export const getAdapter = (slug: string): GameAdapter | undefined => (Object.hasOwn(adapters, slug) ? adapters[slug] : undefined)

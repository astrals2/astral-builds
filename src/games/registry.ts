import type { GameAdapter } from '@/core/types'
import { destiny2 } from './destiny-2'
import { eldenRing } from './elden-ring'
import { genshinImpact } from './genshin-impact'
import { helldivers2 } from './helldivers-2'
import { monsterHunterWilds } from './monster-hunter-wilds'
import { monsterHunterWorld } from './monster-hunter-world'
import { leagueOfLegends } from './league-of-legends'
import { dota2 } from './dota-2'
import { mobileLegends } from './mobile-legends-bang-bang'
import { honkaiStarRail } from './honkai-star-rail'
import { zenlessZoneZero } from './zenless-zone-zero'
import { summonersWar } from './summoners-war-sky-arena'
import { epicSeven } from './epic-seven'
import { darkSouls3 } from './dark-souls-iii'
import { lordsOfTheFallen } from './lords-of-the-fallen-2023'
import { dofus } from './dofus'
import { wakfu } from './wakfu'
import { monsterHunterRise } from './monster-hunter-rise'
import { monsterHunterGenerationsUltimate } from './monster-hunter-generations-ultimate'
import { diablo2Resurrected } from './diablo-ii-resurrected'
import { worldOfWarcraftClassic } from './world-of-warcraft-classic'
import { pathOfExile } from './path-of-exile'
import { pathOfExile2 } from './path-of-exile-2'
import { diablo3 } from './diablo-iii'
import { diablo4 } from './diablo-iv'
import { division2 } from './tom-clancys-the-division-2'
import { darkSouls } from './dark-souls'
import { darkSouls2 } from './dark-souls-ii'
import { arcaneOdyssey } from './arcane-odyssey'
import { neverwinter } from './neverwinter'
import { warframe } from './warframe'

/** The only place that lists adapters. Adding a game means adding a line here. */
export const adapters: Record<string, GameAdapter> = Object.fromEntries(
  [eldenRing, monsterHunterWorld, monsterHunterWilds, warframe, genshinImpact, destiny2, helldivers2, leagueOfLegends, dota2, mobileLegends, honkaiStarRail, zenlessZoneZero, summonersWar, epicSeven, darkSouls3, lordsOfTheFallen, dofus, wakfu, monsterHunterRise, monsterHunterGenerationsUltimate, diablo2Resurrected, worldOfWarcraftClassic, pathOfExile, pathOfExile2, diablo3, diablo4, division2, darkSouls, darkSouls2, arcaneOdyssey, neverwinter].map((a) => [a.slug, a]),
)
export const getAdapter = (slug: string): GameAdapter | undefined => (Object.hasOwn(adapters, slug) ? adapters[slug] : undefined)
 
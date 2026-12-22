import type { GameDataset } from '../../../src/core/types'
import type { Plan } from '../derive'
import type { Spec } from '../specs'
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
import { helldivers2 } from './helldivers-2'
import { neverwinter } from './neverwinter'
import { oldSchoolRunescape } from './old-school-runescape'
import { lastEpoch } from './last-epoch'
import { towerOfFantasy } from './tower-of-fantasy'
import { pokemonUnite } from './pokemon-unite'
import { titanQuest } from './titan-quest'
import { borderlands2 } from './borderlands-2'
import { torchlight2 } from './torchlight-ii'
import { ragnarokOnline } from './ragnarok-online'
import { palworld } from './palworld'
import { terraria } from './terraria'
import { lineage2 } from './lineage-ii'

import { battleForWesnoth } from './battle-for-wesnoth'
import { heroesOfTheStorm } from './heroes-of-the-storm'
import { cataclysmDda } from './cataclysm-dda'
import { yuGiOhMasterDuel } from './yu-gi-oh-master-duel'
import { yugiohDuelLinks } from './yugioh-duel-links'
import { sorceryContestedRealm } from './sorcery-contested-realm'
import { nethack } from './nethack'
import { shatteredPixelDungeon } from './shattered-pixel-dungeon'
import { dungeonCrawlStoneSoup } from './dungeon-crawl-stone-soup'
import { fireEmblemHeroes } from './fire-emblem-heroes'
import { arknights } from './arknights'
import { recipeBuilds, recipeSpecs } from './recipe'
import { siege } from '../../../src/games/rainbow-six-siege'
import { pokemonBuilds } from './pokemon'
import { worldOfWarcraft } from './world-of-warcraft'
import { adventureQuestWorlds } from './adventurequest-worlds'
import { demonsSouls } from './demons-souls'
import { punishingGrayRaven } from './punishing-gray-raven'
import { muOnline } from './mu-online'
import { ultimaOnline } from './ultima-online'
import { diablo } from './diablo'

export type Quick = Pick<Spec, 'title' | 'category' | 'objective' | 'equip' | 'summary' | 'when'> & Partial<Pick<Spec, 'avoid' | 'adapt' | 'inputs' | 'slots' | 'pool' | 'allocate' | 'limits'>>
export interface GameBuilds {
  /** One entry for each published build. */
  specs(d: GameDataset): Quick[]
  /** What to raise in slots the goal leaves empty: [metric, reason]. */
  fill?: [string, string][]
  /** Ends each summary. Defaults to saying the build was found by search. */
  origin?: string
  plan?: Partial<Plan>
}
export const GAMES: Record<string, GameBuilds> = {
  'league-of-legends': leagueOfLegends,
  'dota-2': dota2,
  'mobile-legends-bang-bang': mobileLegends,
  'honkai-star-rail': honkaiStarRail,
  'zenless-zone-zero': zenlessZoneZero,
  'summoners-war-sky-arena': summonersWar,
  'epic-seven': epicSeven,
  'dark-souls-iii': darkSouls3,
  'lords-of-the-fallen-2023': lordsOfTheFallen,
  'dofus': dofus,
  'wakfu': wakfu,
  'monster-hunter-rise': monsterHunterRise,
  'monster-hunter-generations-ultimate': monsterHunterGenerationsUltimate,
  'diablo-ii-resurrected': diablo2Resurrected,
  'world-of-warcraft-classic': worldOfWarcraftClassic,
  'path-of-exile': pathOfExile,
  'path-of-exile-2': pathOfExile2,
  'diablo-iii': diablo3,
  'diablo-iv': diablo4,
  'tom-clancys-the-division-2': division2,
  'dark-souls': darkSouls,
  'dark-souls-ii': darkSouls2,
  'arcane-odyssey': arcaneOdyssey,
  'helldivers-2': helldivers2,
  'neverwinter': neverwinter,
  'old-school-runescape': oldSchoolRunescape,
  'last-epoch': lastEpoch,
  'tower-of-fantasy': towerOfFantasy,
  'pokemon-unite': pokemonUnite,
  'titan-quest': titanQuest,
  'borderlands-2': borderlands2,
  'torchlight-ii': torchlight2,
  'ragnarok-online': ragnarokOnline,
  'palworld': palworld,
  'terraria': terraria,
  'lineage-ii': lineage2,
  'battle-for-wesnoth': battleForWesnoth,
  'heroes-of-the-storm': heroesOfTheStorm,
  'cataclysm-dda': cataclysmDda,
  'yu-gi-oh-master-duel': yuGiOhMasterDuel,
  'yugioh-duel-links': yugiohDuelLinks,
  'sorcery-contested-realm': sorceryContestedRealm,
  nethack,
  'shattered-pixel-dungeon': shatteredPixelDungeon,
  'dungeon-crawl-stone-soup': dungeonCrawlStoneSoup,
  'fire-emblem-heroes': fireEmblemHeroes,
  arknights,
  'world-of-warcraft': worldOfWarcraft,
  'adventurequest-worlds': adventureQuestWorlds,
  'demons-souls': demonsSouls,
  'punishing-gray-raven': punishingGrayRaven,
  'mu-online': muOnline,
  'ultima-online': ultimaOnline,
  diablo,
  'rainbow-six-siege': { specs: (d) => recipeSpecs(siege, d.items) },
  ...pokemonBuilds,
  ...recipeBuilds,
}

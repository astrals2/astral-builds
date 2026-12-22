import { writeFileSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { datasetSchema } from '../../src/core/dataset-schema'
import { diffDatasets } from '../../src/core/diff'
import type { GameDataset } from '../../src/core/types'
import { runGames, type GameRun, type Report } from './pipeline'
import { recipeSources } from './sources/recipe'
import { pokemonSources } from './sources/pokemon'
import { uniqueIds } from './util'

const SOURCES: Record<string, () => Promise<GameDataset>> = {
  'monster-hunter-world': async () => (await import('./sources/monster-hunter')).world(),
  'monster-hunter-wilds': async () => (await import('./sources/monster-hunter')).wilds(),
  warframe: async () => (await import('./sources/warframe')).warframe(),
  'elden-ring': async () => (await import('./sources/elden-ring')).eldenRing(),
  'genshin-impact': async () => (await import('./sources/genshin')).genshinImpact(),
  'league-of-legends': async () => (await import('./sources/league-of-legends')).leagueOfLegends(),
  'dota-2': async () => (await import('./sources/dota-2')).dota2(),
  'mobile-legends-bang-bang': async () => (await import('./sources/mobile-legends-bang-bang')).mobileLegends(),
  'honkai-star-rail': async () => (await import('./sources/honkai-star-rail')).honkaiStarRail(),
  'zenless-zone-zero': async () => (await import('./sources/zenless-zone-zero')).zenlessZoneZero(),
  'summoners-war-sky-arena': async () => (await import('./sources/summoners-war-sky-arena')).summonersWar(),
  'epic-seven': async () => (await import('./sources/epic-seven')).epicSeven(),
  'dark-souls-iii': async () => (await import('./sources/dark-souls-iii')).darkSouls3(),
  'lords-of-the-fallen-2023': async () => (await import('./sources/lords-of-the-fallen-2023')).lordsOfTheFallen(),
  'dofus': async () => (await import('./sources/dofus')).dofus(),
  'wakfu': async () => (await import('./sources/wakfu')).wakfu(),
  'monster-hunter-rise': async () => (await import('./sources/monster-hunter-rise')).monsterHunterRise(),
  'monster-hunter-generations-ultimate': async () => (await import('./sources/monster-hunter-generations-ultimate')).monsterHunterGenerationsUltimate(),
  'diablo-ii-resurrected': async () => (await import('./sources/diablo-ii-resurrected')).diablo2Resurrected(),
  'world-of-warcraft-classic': async () => (await import('./sources/world-of-warcraft-classic')).worldOfWarcraftClassic(),
  'path-of-exile': async () => (await import('./sources/path-of-exile')).pathOfExile(),
  'path-of-exile-2': async () => (await import('./sources/path-of-exile-2')).pathOfExile2(),
  'diablo-iii': async () => (await import('./sources/diablo-iii')).diablo3(),
  'diablo-iv': async () => (await import('./sources/diablo-iv')).diablo4(),
  'tom-clancys-the-division-2': async () => (await import('./sources/tom-clancys-the-division-2')).division2(),
  'dark-souls': async () => (await import('./sources/souls-armour')).darkSouls(),
  'dark-souls-ii': async () => (await import('./sources/souls-armour')).darkSouls2(),
  'arcane-odyssey': async () => (await import('./sources/arcane-odyssey')).arcaneOdyssey(),
  'helldivers-2': async () => (await import('./sources/helldivers-2')).helldivers2(),
  'neverwinter': async () => (await import('./sources/neverwinter')).neverwinter(),
  'old-school-runescape': async () => (await import('./sources/old-school-runescape')).oldSchoolRunescape(),
  'last-epoch': async () => (await import('./sources/last-epoch')).lastEpoch(),
  'tower-of-fantasy': async () => (await import('./sources/tower-of-fantasy')).towerOfFantasy(),
  'pokemon-unite': async () => (await import('./sources/pokemon-unite')).pokemonUnite(),
  'titan-quest': async () => (await import('./sources/titan-quest')).titanQuest(),
  'borderlands-2': async () => (await import('./sources/borderlands-2')).borderlands2(),
  'torchlight-ii': async () => (await import('./sources/torchlight-ii')).torchlight2(),
  'ragnarok-online': async () => (await import('./sources/ragnarok-online')).ragnarokOnline(),
  'palworld': async () => (await import('./sources/palworld')).palworld(),
  'terraria': async () => (await import('./sources/terraria')).terraria(),
  'lineage-ii': async () => (await import('./sources/lineage-ii')).lineage2(),
  'battle-for-wesnoth': async () => (await import('./sources/battle-for-wesnoth')).battleForWesnoth(),
  'heroes-of-the-storm': async () => (await import('./sources/heroes-of-the-storm')).heroesOfTheStorm(),
  'cataclysm-dda': async () => (await import('./sources/cataclysm-dda')).cataclysmDda(),
  'yugioh-duel-links': async () => (await import('./sources/yu-gi-oh-master-duel')).yugiohDuelLinks(),
  'sorcery-contested-realm': async () => (await import('./sources/sorcery-contested-realm')).sorceryContestedRealm(),
  'yu-gi-oh-master-duel': async () => (await import('./sources/yu-gi-oh-master-duel')).yuGiOhMasterDuel(),
  'dungeon-crawl-stone-soup': async () => (await import('./sources/dungeon-crawl-stone-soup')).dungeonCrawlStoneSoup(),
  'shattered-pixel-dungeon': async () => (await import('./sources/shattered-pixel-dungeon')).shatteredPixelDungeon(),
  nethack: async () => (await import('./sources/nethack')).nethack(),
  'fire-emblem-heroes': async () =>(await import('./sources/fire-emblem-heroes')).fireEmblemHeroes(),
  arknights: async () => (await import('./sources/arknights')).arknights(),
  'world-of-warcraft': async () => (await import('./sources/world-of-warcraft')).worldOfWarcraft(),
  'adventurequest-worlds': async () => (await import('./sources/adventurequest-worlds')).adventureQuestWorlds(),
  'demons-souls': async () => (await import('./sources/demons-souls')).demonsSouls(),
  'punishing-gray-raven': async () => (await import('./sources/punishing-gray-raven')).punishingGrayRaven(),
  'mu-online': async () => (await import('./sources/mu-online')).muOnline(),
  'ultima-online': async () => (await import('./sources/ultima-online')).ultimaOnline(),
  diablo: async () => (await import('./sources/diablo')).diablo(),
  'rainbow-six-siege': async () => (await import('./sources/rainbow-six-siege')).rainbowSixSiege(),
  ...pokemonSources,
  ...recipeSources,
  'destiny-2': async () => (await import('./sources/destiny')).destiny2(),
}

const only = process.argv.slice(2)
const unknown = only.filter((s) => !SOURCES[s])
if (unknown.length) throw new Error(`Unknown game: ${unknown.join(', ')}. Known: ${Object.keys(SOURCES).join(', ')}`)
await mkdir('data/games', { recursive: true })
const REPORT = '.cache/ingest-report.json'
await mkdir('.cache', { recursive: true })
const report = await readFile(REPORT, 'utf8').then((t) => JSON.parse(t) as Report, (): Report => ({ games: {}, pending: [] }))

async function fetchGame(slug: string): Promise<GameRun> {
  const raw = await SOURCES[slug]!()
  const next = datasetSchema.parse({ ...raw, items: uniqueIds(raw.items) }) as GameDataset
  const file = `data/games/${slug}.json`
  const previous = await readFile(file, 'utf8').then((t) => JSON.parse(t) as GameDataset, () => null)
  // A source that suddenly loses a third of its items is broken, not updated.
  if (previous && next.items.length < previous.items.length * 0.66) throw new Error(`${slug}: ${previous.items.length} -> ${next.items.length} items; refusing to overwrite`)
  const diff = previous ? diffDatasets(previous, next) : null
  // Some sources only have a date for a version. A new date with the same facts is not an update.
  const same = previous && diff && !diff.added.length && !diff.removed.length && !diff.changed.length && JSON.stringify(previous.aux) === JSON.stringify(next.aux)
  const kept = same ? previous : next
  const facts = { version: kept.version, items: kept.items.length, sources: kept.sources.map(({ name, url, licence, reliability, verifiedAt }) => ({ name, url, licence, reliability, verifiedAt })) }
  if (same) return { ...facts, changed: false, summary: `${slug} [${previous.version}] unchanged` }
  await writeFile(file, JSON.stringify(next))
  const kinds = Object.entries(Object.groupBy(next.items, (i) => i.kind)).map(([k, v]) => `${k} ${v!.length}`).join(', ')
  return { ...facts, changed: true, summary: `${slug} [${next.version}] ${next.items.length} items (${kinds})${diff ? ` | +${diff.added.length} -${diff.removed.length} ~${diff.changed.length}` : ''}` }
}

const slugs = only.length ? only : Object.keys(SOURCES), start = Date.now()
await runGames(slugs, fetchGame, report, (r) => writeFileSync(REPORT, JSON.stringify(r, null, 1)))
for (const slug of slugs) { const e = report.games[slug]!; if (e.ok) console.log(`${e.summary} | ${e.ms} ms`); else { console.error(`FAILED ${slug}: ${e.error}`); process.exitCode = 1 } }
console.log(`${slugs.length} games in ${Date.now() - start} ms, ${slugs.filter((g) => !report.games[g]!.ok).length} failed`)

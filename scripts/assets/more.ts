import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
/** More picture sources, one function per game family. A URL is only kept if its server answers it. */
import { byName, json, key, path, table, type Lookup, type Source } from './lib'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const raw = 'https://raw.githubusercontent.com'
/** File names of a repository, read from a bare clone: the listing API allows only 60 calls an hour. */
const tree = async (repo: string, branch: string): Promise<string[]> => {
  const dir = mkdtempSync(join(tmpdir(), 'tree-'))
  try {
    execFileSync('git', ['clone', '--quiet', '--depth=1', '--filter=blob:none', '--no-checkout', ...(branch === 'HEAD' ? [] : ['--branch', branch]), `https://github.com/${repo}.git`, dir])
    return execFileSync('git', ['-C', dir, '-c', 'core.quotePath=false', 'ls-tree', '-r', '--name-only', 'HEAD'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean)
  } finally { rmSync(dir, { recursive: true, force: true }) }
}
const file = (p: string) => p.split('/').pop()!.replace(/\.\w+$/, '')

const pokemon: Source = async () => {
  const csv = await (await fetch(`${raw}/PokeAPI/pokeapi/master/data/v2/csv/pokemon.csv`)).text()
  const art = `${raw}/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork`
  const rows = table(csv.trim().split('\n').slice(1).map((l) => l.split(',')).map((c) => [c[1], `${art}/${c[0]}.png`]))
  // The species name alone stands for its first form ("giratina" for "giratina-altered").
  for (const l of csv.trim().split('\n').slice(1)) { const [id, name] = l.split(','); const first = key(name!.split('-')[0]!); if (Number(id) < 10000 && !rows.has(first)) rows.set(first, `${art}/${id}.png`) }
  return (i) => (i.kind === 'pokemon' ? rows.get(key(i.name)) : undefined)
}

const runescape: Source = async () => {
  const items = Object.values<Any>(await json(`${raw}/0xNeffarion/osrsreboxed-db/master/docs/items-summary.json`))
  return byName(table(items.reverse().map((i) => [i.name, `https://static.runelite.net/cache/item/icon/${i.id}.png`])))
}

const ragnarok: Source = async () => (i) => { const id = i.kind !== 'character' && /-(\d+)$/.exec(i.id)?.[1]; return id ? `https://static.divine-pride.net/images/items/item/${id}.png` : undefined }

const starRail: Source = async () => {
  const base = `${raw}/Mar-7th/StarRailRes/master`
  const files = await Promise.all(['characters', 'light_cones', 'relic_sets'].map((f) => json(`${base}/index_min/en/${f}.json`)))
  return byName(...files.map((f) => table(Object.values<Any>(f).map((x) => [x.name, x.icon && `${base}/${x.icon}`]))))
}

const zenless: Source = async () => {
  const store = `${raw}/EnkaNetwork/API-docs/master/store/zzz`
  const [agents, engines, locs] = await Promise.all(['avatars', 'weapons', 'locs'].map((f) => json(`${store}/${f}.json`)))
  const name = (k: string) => locs.en[k] as string | undefined
  return byName(
    table(Object.values<Any>(agents).map((a) => [name(a.Name), a.Image && `https://enka.network${a.Image}`])),
    table(Object.values<Any>(engines).map((w) => [name(w.ItemName), w.ImagePath && `https://enka.network${w.ImagePath}`])))
}

const destiny: Source = async () => {
  const m = await json('https://www.bungie.net/Platform/Destiny2/Manifest/')
  const defs = await json(`https://www.bungie.net${m.Response.jsonWorldComponentContentPaths.en.DestinyInventoryItemDefinition}`)
  const url = (d: Any) => d?.displayProperties?.hasIcon && `https://www.bungie.net${d.displayProperties.icon}`
  const names = table(Object.values<Any>(defs).map((d) => [d.displayProperties?.name, url(d) || undefined]))
  return (i) => url(defs[String(i.data?.hash)]) || names.get(key(i.name))
}

const eldenRing: Source = async () => {
  const all = async (kind: string) => {
    const rows: Any[] = []
    for (let page = 0; ; page++) { const r = await json(`https://eldenring.fanapis.com/api/${kind}?limit=100&page=${page}`); rows.push(...r.data); if (!r.data.length || rows.length >= r.total) return rows }
  }
  const tables = await Promise.all(['weapons', 'shields', 'armors', 'talismans', 'ashes', 'spirits', 'sorceries', 'incantations', 'classes'].map(async (k) => table((await all(k)).map((x) => [x.name, x.image]))))
  return byName(...tables)
}

const storm: Source = async () => {
  const base = `${raw}/heroespatchnotes/heroes-talents/master`
  const files = (await tree('heroespatchnotes/heroes-talents', 'master')).filter((p) => /^hero\/.+\.json$/.test(p))
  const heroes = await Promise.all(files.map((f) => json(`${base}/${f}`)))
  const talent = (i: string) => `${base}/images/talents/${i}`
  const rows: [string, string][] = heroes.flatMap((h) => [[h.name, `${base}/images/heroes/${h.icon}`] as [string, string],
    ...[...Object.values<Any>(h.abilities).flat(), ...Object.values<Any>(h.talents).flat()].filter((a) => a.icon).map((a) => [`${h.name}|${a.name}`, talent(a.icon)] as [string, string])])
  const all = table(rows), loose = table(rows.map(([n, u]) => [n.split('|').pop(), u]))
  return (i) => { const hero = (i.data?.classes as string[] | undefined)?.[0]; return (hero && all.get(key(hero) + key(i.name))) || loose.get(key(i.name)) }
}

const isaac: Source = async () => {
  const files = (await tree('Hyphen-ated/RebirthItemTracker', 'master')).filter((p) => /^collectibles\/(antibirth\/)?collectibles_\d+\.png$/.test(p))
  const at = new Map(files.map((p) => [Number(/_(\d+)\.png/.exec(p)![1]), `${raw}/Hyphen-ated/RebirthItemTracker/master/${p}`]))
  return (i) => at.get(Number(/(\d+)$/.exec(i.id)?.[1]))
}

/** Repositories that keep one picture per thing, named after it. */
const repoFiles = (repo: string, branch: string, keep: RegExp, name = file): Source => async () =>
  byName(table((await tree(repo, branch)).filter((p) => keep.test(p)).map((p) => [name(p), `${raw}/${repo}/${branch}/${path(p)}`])))

// Variants are numbered: mace1, chain_mail2. The first one stands for the item.
const crawl: Source = repoFiles('crawl/crawl', '0.33.1', /^crawl-ref\/source\/rltiles\/item\/(weapon|armour)\/(?!artefact).*\.png$/, (p) => file(p).replace(/\d+$/, '').replace(/_/g, ' '))
/** "Drake Burner" is units/drakes/burner.png; "Spearman" is units/human-loyalists/spearman.png. */
const wesnoth: Source = async () => {
  const files = (await tree('wesnoth/wesnoth', 'master')).filter((p) => /^data\/core\/images\/units\/.*\/[^-/]+\.png$/.test(p))
  const at = (p: string) => `${raw}/wesnoth/wesnoth/master/${path(p)}`
  const rows = table(files.flatMap((p): [string, string][] => {
    const dir = p.split('/').at(-2)!.replace(/s$/, '')
    return [[dir + file(p), at(p)], [file(p), at(p)]]
  }))
  return (i) => rows.get(key(i.name.replace(/^female\^/, '')))
}

const wowClassic: Source = async () => {
  const db = await json(`${raw}/wowsims/classic/master/assets/database/db.json`)
  const icon = new Map<number, string>(db.items.map((x: Any) => [x.id, x.icon]))
  return (i) => { const name = icon.get(Number(/-(\d+)$/.exec(i.id)?.[1])); return name ? `https://wow.zamimg.com/images/wow/icons/large/${name}.jpg` : undefined }
}
const wow: Source = async () => {
  const items: Any[] = await json('https://www.raidbots.com/static/data/live/equippable-items.json')
  return byName(table(items.map((x) => [x.name, x.icon && `https://wow.zamimg.com/images/wow/icons/large/${x.icon}.jpg`])))
}

const pathOfExile = (root: string): Source => async () => {
  const [bases, uniques] = await Promise.all(['base_items', 'uniques'].map((f) => json(`${root}/${f}.min.json`).catch(() => ({}))))
  const art = (x: Any) => x.visual_identity?.dds_file && `${root}/${path(x.visual_identity.dds_file.replace(/\.dds$/, '.png'))}`
  return byName(table(Object.values<Any>(uniques).map((x) => [x.name, art(x)])), table(Object.values<Any>(bases).filter((x) => x.release_state !== 'unreleased').map((x) => [x.name, art(x)])))
}

const arknights: Source = async () => {
  const chars = await json(`${raw}/Kengxxiao/ArknightsGameData_YoStar/main/en_US/gamedata/excel/character_table.json`)
  const base = `${raw}/yuanyan3060/ArknightsGameResource/main`
  const rows = table(Object.entries<Any>(chars).map(([id, c]) => [c.name, `${base}/avatar/${id}.png`]))
  // Operator, skill and module all carry the operator in their class list.
  return (i) => rows.get(key(i.name)) ?? rows.get(key(((i.data?.classes as string[] | undefined)?.[0] ?? '')))
}

const summonersWar: Source = async (items) => {
  const rows: [string, string][] = []
  for (let url: string | null = 'https://swarfarm.com/api/v2/monsters/?page_size=100'; url;) {
    const r: Any = await json(url)
    rows.push(...r.results.map((m: Any) => [m.name, `https://swarfarm.com/static/herders/images/monsters/${m.image_filename}`]))
    url = r.next
  }
  return items.length ? byName(table(rows)) : () => undefined
}

const mobileLegends: Source = async () => {
  const heroes = (await json(`${raw}/p3hndrx/MLBB-API/main/v1/hero-meta-final.json`)).data
  return byName(table(heroes.map((h: Any) => [h.hero_name, h.portrait || undefined])))
}

/** The site files each creature under the game's internal code name. */
const palworld: Source = async () => {
  const { species } = await json(`${raw}/palsphere/palsphere-data/HEAD/data/species.json`)
  return byName(table(species.map((s: Any) => [s.displayName, `https://palsphere.app/assets/pals-lg/${s.codename.toLowerCase()}.webp`])))
}

const dofus: Source = async (items) => {
  const wanted = items.map((i) => i.data?.unique).filter((u) => /^\d+$/.test(String(u))).map(String)
  const img = new Map<string, string>()
  for (let n = 0; n < wanted.length; n += 40) {
    const query = wanted.slice(n, n + 40).map((id) => `id[$in][]=${id}`).join('&')
    for (const x of (await json(`https://api.dofusdb.fr/items?${query}&$limit=50`)).data) if (x.img) img.set(String(x.id), x.img)
  }
  return (i) => img.get(String(i.data?.unique))
}

/** Calculator repositories that ship an icon per item, named after it. */
const ICONS = (repo: string) => repoFiles(repo, 'HEAD', /\.(png|webp|jpg)$/i)

const lineage: Source = async () => {
  const dir = `${raw}/pmbstyle/L2Solo/HEAD/src/WorldObserver/public/item-icons`
  const { items } = await json(`${dir}/index.json`)
  return (i) => { const icon = items[/-(\d+)$/.exec(i.id)?.[1] ?? '']?.localFile; return icon ? `${dir}/${icon}` : undefined }
}

const torchlight: Source = async () => {
  const repo = `${raw}/Faust404/Torchlight-2-Database/HEAD`
  // Names are in the CSV next to the icon; fields are quoted, and only the first five are needed.
  const rows = (await (await fetch(`${repo}/data/csv/items.csv`)).text()).split('\n').map((l) => l.split('","'))
  const icons = new Map((await tree('Faust404/Torchlight-2-Database', 'HEAD')).filter((p) => /^data\/icons\/.+\.png$/.test(p)).map((p) => [key(file(p)), `${repo}/${path(p)}`]))
  return byName(table(rows.map((c) => [c[4], icons.get(key(c[1] ?? ''))])))
}

/** Icons are named class-skill. */
const borderlands: Source = async () => {
  const rows = table((await tree('seigler/bl2skills.com', 'HEAD')).filter((p) => /^icons\/.+\.png$/.test(p)).map((p) => [file(p).replace(/-\d+$/, ''), `${raw}/seigler/bl2skills.com/HEAD/${p}`]))
  return (i) => rows.get(key(((i.data?.classes as string[] | undefined)?.[0] ?? '') + i.name))
}

export const MORE: Record<string, Source> = {
  'stardew-valley': ICONS('chiefpansancolt/stardew-valley-data'), 'titan-quest': ICONS('ByteSquire/TitanQuestCalculator'), 'epic-seven': ICONS('dandancow874/epic7-calc-mobile'),
  'helldivers-2': ICONS('damiascus/helldivers-hub-loadout-data'), 'last-epoch': ICONS('Musholic/LastEpochPlanner'), 'lineage-ii': lineage, 'torchlight-ii': torchlight, 'borderlands-2': borderlands,
  ...Object.fromEntries(['red-blue-yellow', 'gold-silver-crystal', 'ruby-sapphire-emerald', 'diamond-pearl-platinum', 'black-white', 'x-y', 'sun-moon', 'sword-shield', 'scarlet-violet', 'unite'].map((g) => [`pokemon-${g}`, pokemon])),
  'old-school-runescape': runescape, 'ragnarok-online': ragnarok, 'honkai-star-rail': starRail, 'zenless-zone-zero': zenless, 'destiny-2': destiny,
  'elden-ring': eldenRing, 'heroes-of-the-storm': storm, 'the-binding-of-isaac-rebirth': isaac, 'the-binding-of-isaac-repentance': isaac,
  'dungeon-crawl-stone-soup': crawl, 'battle-for-wesnoth': wesnoth, 'world-of-warcraft-classic': wowClassic, 'world-of-warcraft': wow,
  'path-of-exile': pathOfExile('https://repoe-fork.github.io'), 'path-of-exile-2': pathOfExile('https://repoe-fork.github.io/poe2'),
  arknights, 'summoners-war-sky-arena': summonersWar, 'mobile-legends-bang-bang': mobileLegends, palworld, dofus,
}
export type { Lookup }

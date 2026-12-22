/** Writes data/assets/<game>.json (item id to picture URL) from the publishers' or community picture servers. Run: npx tsx scripts/assets/build.ts */
import { readFileSync, writeFileSync } from 'node:fs'
// @ts-expect-error -- the package types do not declare a module
import genshin from 'genshin-db'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
type Lookup = (item: { kind: string; name: string }) => string | undefined

const json = async (url: string): Promise<Any> => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json() }
export const key = (name: string) => name.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')
/** Several kinds can share a name, so each kind reads only its own table. */
const table = (rows: [string, string][]) => new Map(rows.map(([name, url]) => [key(name), url]))

async function league(): Promise<Lookup> {
  const cdn = 'https://ddragon.leagueoflegends.com/cdn', v = (await json('https://ddragon.leagueoflegends.com/api/versions.json'))[0]
  const data = (file: string) => json(`${cdn}/${v}/data/en_US/${file}.json`)
  const [champions, items, spells, runes] = await Promise.all([data('champion'), data('item'), data('summoner'), data('runesReforged')])
  const champion = table(Object.values<Any>(champions.data).map((c) => [c.name, `${cdn}/${v}/img/champion/${c.id}.png`]))
  // The first entry of a name is the Summoner's Rift one; later ids are copies for other modes.
  const item = table(Object.entries<Any>(items.data).reverse().map(([id, i]) => [i.name, `${cdn}/${v}/img/item/${id}.png`]))
  const spell = table(Object.values<Any>(spells.data).map((s) => [s.name, `${cdn}/${v}/img/spell/${s.id}.png`]))
  const rune = table(runes.flatMap((p: Any) => p.slots.flatMap((s: Any) => s.runes.map((r: Any) => [r.name, `${cdn}/img/${r.icon}`]))))
  return (i) => ({ champion, spell, keystone: rune, rune }[i.kind] ?? item).get(key(i.name))
}

async function dota(): Promise<Lookup> {
  const raw = 'https://raw.githubusercontent.com/odota/dotaconstants/master/build', cdn = 'https://cdn.cloudflare.steamstatic.com'
  const [heroes, items] = await Promise.all([json(`${raw}/heroes.json`), json(`${raw}/items.json`)])
  const rows = (o: Any, name: string): [string, string][] => Object.values<Any>(o).filter((x) => x[name] && x.img).map((x) => [x[name], cdn + x.img.replace(/\?.*$/, '')])
  const hero = table(rows(heroes, 'localized_name')), item = table(rows(items, 'dname'))
  return (i) => (i.kind === 'hero' ? hero : item).get(key(i.name))
}

async function warframe(): Promise<Lookup> {
  const all: Any[] = (await Promise.all(['Primary', 'Secondary', 'Melee', 'Mods', 'Warframes', 'Arcanes'].map((f) => json(`https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/${f}.json`)))).flat()
  // cdn.warframestat.us only redirects here, and a content policy judges the address after a redirect.
  const url = (x: Any) => `https://raw.githubusercontent.com/wfcd/warframe-items/master/data/img/${x.imageName}`
  const pick = (keep: (c: string) => boolean) => table(all.filter((x) => x.imageName && keep(x.category)).reverse().map((x) => [x.name, url(x)]))
  const mods = pick((c) => c === 'Mods'), arcanes = pick((c) => c === 'Arcanes'), gear = pick((c) => c !== 'Mods' && c !== 'Arcanes')
  return (i) => (/mod$|^aura$|^stance$|exilus/.test(i.kind) ? mods : /arcane/.test(i.kind) ? arcanes : gear).get(key(i.name))
}

async function impact(): Promise<Lookup> {
  const url = (file?: string) => (file ? `https://enka.network/ui/${file}.png` : undefined)
  return (i) => {
    if (i.kind === 'character') return url((genshin.characters(i.name) as Any)?.images?.filename_icon)
    if (i.kind === 'weapon') return url((genshin.weapons(i.name) as Any)?.images?.filename_icon)
    if (i.kind === 'artifact-set') return url((genshin.artifacts(i.name) as Any)?.images?.filename_flower)
    return undefined
  }
}

const SOURCES = { 'league-of-legends': league, 'dota-2': dota, warframe, 'genshin-impact': impact }

for (const [slug, source] of Object.entries(SOURCES)) {
  const items: { id: string; kind: string; name: string }[] = JSON.parse(readFileSync(`data/games/${slug}.json`, 'utf8')).items
  const find = await source()
  const found = items.flatMap((i): [string, string][] => { const u = find(i); return u ? [[i.id, u]] : [] })
  writeFileSync(`data/assets/${slug}.json`, JSON.stringify(Object.fromEntries(found.sort(([a], [b]) => a.localeCompare(b))), null, 0) + '\n')
  const missing = items.filter((i) => !found.some(([id]) => id === i.id))
  // A sample, to catch a moved folder without asking the server for every file.
  const sample = found.filter((_, n) => n % Math.ceil(found.length / 12) === 0)
  const broken = (await Promise.all(sample.map(async ([, u]) => ((await fetch(u, { method: 'HEAD', redirect: 'manual' })).status === 200 ? null : u)))).filter(Boolean)
  console.log(`${slug}: ${found.length}/${items.length} pictures; ${broken.length}/${sample.length} sampled broken ${broken.slice(0, 3).join(' ')}`)
  console.log('  no picture:', Object.entries(Object.groupBy(missing, (i) => i.kind)).map(([k, v]) => `${k} ${v!.length}`).join(', '))
}

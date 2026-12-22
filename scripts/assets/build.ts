/** Writes data/assets/<game>.json (item id to picture URL) from the publishers' or community picture servers. Run: npx tsx scripts/assets/build.ts */
import { readFileSync, writeFileSync } from 'node:fs'
// @ts-expect-error -- the package types do not declare a module
import genshin from 'genshin-db'

import { json, key, table } from './lib'
import { MORE } from './more'
import { WIKIS } from './wiki'
import type { Item, Lookup, Source } from './lib'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any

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

const SOURCES: Record<string, Source> = { 'league-of-legends': league, 'dota-2': dota, warframe, 'genshin-impact': impact, ...MORE }
for (const [slug, extra] of Object.entries(WIKIS)) {
  const first = SOURCES[slug]
  SOURCES[slug] = first ? async (items) => { const a = await first(items), b = await extra(items.filter((i) => !a(i))); return (i) => a(i) ?? b(i) } : extra
}

/** Only addresses that answer 200 themselves: the content policy judges the address after a redirect. */
const answers = async (url: string) => {
  // These come straight from the wiki's own API. Their image server refuses scripts and serves browsers: it is checked in one, not here.
  if (url.startsWith('https://static.wikia.nocookie.net/')) return true
  try { return (await fetch(url, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20_000) })).status === 200 } catch { return false }
}
async function alive(urls: string[]) {
  const good = new Set<string>(), queue = [...new Set(urls)]
  await Promise.all(Array.from({ length: 12 }, async () => { for (let u = queue.pop(); u; u = queue.pop()) if (await answers(u)) good.add(u) }))
  return good
}

const only = process.argv.slice(2)
for (const [slug, source] of Object.entries(SOURCES)) {
  if (only.length && !only.includes(slug)) continue
  try {
    const items: Item[] = JSON.parse(readFileSync(`data/games/${slug}.json`, 'utf8')).items
    const find = await source(items)
    const found = items.flatMap((i): [string, string][] => { const u = find(i); return u ? [[i.id, u]] : [] })
    const good = await alive(found.map(([, u]) => u)), kept = found.filter(([, u]) => good.has(u))
    console.log(`${slug}: ${kept.length}/${items.length} pictures (${found.length - kept.length} did not answer)`)
    // A server that is down today must not erase what was found before.
    if (kept.length) writeFileSync(`data/assets/${slug}.json`, JSON.stringify(Object.fromEntries(kept.sort(([a], [b]) => a.localeCompare(b)))) + '\n')
  } catch (e) { console.log(`${slug}: FAILED ${(e as Error).message.slice(0, 160)}`) }
}

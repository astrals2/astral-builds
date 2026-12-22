/** The lead picture of each item's page, asked from a wiki's own API in batches. Only wikis whose robots rules do not refuse bots. */
import { key, type Item, type Source } from './lib'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const agent = { 'user-agent': 'AstralBuilds-assets/1.0 (non-commercial fan site)' }
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** `suffix` is how the wiki tells apart pages of one game in a series: "Zweihander (Dark Souls III)". */
/** A page whose picture is the game's logo or key art says nothing about the item. */
const NOT_THE_ITEM = /\/(wiki\.png|[^/]*(logo|key_art|_sounds)[^/]*)(\/|\?|$)/i

/** `unique` drops a picture several items share: on some wikis that is the boss who drops them. */
export const wiki = (api: string, suffix = '', delay = 400, unique = false): Source => async (items) => {
  const found = new Map<string, string>()
  const plain = (name: string) => name.replace(/\s*\(.*?\)\s*/g, ' ').replace(/[[\]{}|#<>]/g, '').trim()
  const ask = async (titles: Map<string, string>) => {
    const list = [...titles.keys()]
    for (let n = 0; n < list.length; n += 50) {
      const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '128', pilimit: '50', redirects: '1', titles: list.slice(n, n + 50).join('|') })
      const r = await fetch(`${api}?${q}`, { headers: agent, signal: AbortSignal.timeout(30_000) })
      if (!r.ok) throw new Error(`${r.status} ${api}`)
      const { query } = (await r.json()) as Any
      // The answer is keyed by the final title: walk back through redirects and normalisation.
      const back = new Map<string, string[]>()
      for (const step of [...(query.normalized ?? []), ...(query.redirects ?? [])]) back.set(step.to, [...(back.get(step.to) ?? []), step.from])
      const origins = (t: string, depth = 0): string[] => [t, ...(depth < 3 ? (back.get(t) ?? []).flatMap((f) => origins(f, depth + 1)) : [])]
      for (const p of query.pages ?? []) if (p.thumbnail) for (const t of origins(p.title)) { const k = titles.get(t); if (k && !found.has(k) && !NOT_THE_ITEM.test(p.thumbnail.source)) found.set(k, p.thumbnail.source) }
      await pause(delay)
    }
  }
  const names = [...new Map(items.map((i) => [key(i.name), plain(i.name)])).entries()].filter(([, t]) => t)
  if (suffix) await ask(new Map(names.map(([k, t]) => [`${t} (${suffix})`, k])))
  await ask(new Map(names.filter(([k]) => !found.has(k)).map(([k, t]) => [t, k])))
  if (unique) {
    const uses = new Map<string, number>()
    for (const url of found.values()) uses.set(url, (uses.get(url) ?? 0) + 1)
    for (const [k, url] of found) if (uses.get(url)! > 3) found.delete(k)
  }
  return (i: Item) => found.get(key(i.name))
}

const fandom = (name: string, suffix = '') => wiki(`https://${name}.fandom.com/api.php`, suffix)
const megaten = (suffix: string) => fandom('megamitensei', suffix)

export const WIKIS: Record<string, Source> = {
  'dark-souls': fandom('darksouls', 'Dark Souls'), 'dark-souls-ii': fandom('darksouls', 'Dark Souls II'), 'dark-souls-iii': fandom('darksouls', 'Dark Souls III'), 'demons-souls': fandom('demonssouls'),
  diablo: fandom('diablo', 'Diablo I'), 'diablo-ii-resurrected': fandom('diablo', 'Diablo II'), 'diablo-iii': fandom('diablo', 'Diablo III'), 'diablo-iv': fandom('diablo', 'Diablo IV'),
  'persona-3': megaten('Persona 3'), 'persona-3-reload': megaten(''), 'persona-4': megaten('Persona 4'), 'persona-4-golden': megaten(''), 'persona-5': megaten('Persona 5'), 'persona-5-royal': megaten(''),
  'shin-megami-tensei-iii-nocturne': megaten('Shin Megami Tensei III: Nocturne'), 'shin-megami-tensei-iv': megaten('Shin Megami Tensei IV'), 'shin-megami-tensei-v': megaten('Shin Megami Tensei V'), 'shin-megami-tensei-v-vengeance': megaten('Shin Megami Tensei V'), 'soul-hackers-2': megaten('Soul Hackers 2'),
  ...Object.fromEntries(['dragon-quest-builders-2', 'dragon-quest-iii-hd-2d', 'dragon-quest-ix', 'dragon-quest-xi'].map((g) => [g, fandom('dragonquest')])),
  // Its robots rules ask for ten seconds between requests.
  'fire-emblem-heroes': wiki('https://fireemblemwiki.org/w/api.php', '', 10_000), 'fire-emblem-three-houses': wiki('https://fireemblemwiki.org/w/api.php', '', 10_000),
  'assassins-creed-odyssey': fandom('assassinscreed'), 'assassins-creed-valhalla': fandom('assassinscreed'),
  'monster-hunter-world': fandom('monsterhunter', 'MHW'), 'monster-hunter-rise': fandom('monsterhunter', 'MHRise'), 'monster-hunter-wilds': fandom('monsterhunter', 'MHWilds'), 'monster-hunter-generations-ultimate': fandom('monsterhunter', 'MHGU'),
  'tom-clancys-the-division-2': fandom('thedivision'), 'rainbow-six-siege': fandom('rainbowsix'), 'battlefield-6': fandom('battlefield'), 'borderlands-2': fandom('borderlands'),
  terraria: wiki('https://terraria.fandom.com/api.php', '', 400, true), 'yugioh-duel-links': fandom('yugioh'), 'yu-gi-oh-master-duel': fandom('yugioh'), 'punishing-gray-raven': fandom('punishing-gray-raven'),
  neverwinter: fandom('neverwinter'), 'tower-of-fantasy': fandom('toweroffantasy'), 'arcane-odyssey': fandom('roblox-arcane-odyssey'), 'ultima-online': fandom('uo'), 'mu-online': fandom('muonline'),
  wakfu: fandom('wakfu'), 'adventurequest-worlds': fandom('aqw'), nethack: fandom('nethack'), 'cataclysm-dda': wiki('https://cdda.fandom.com/w/api.php'), 'unicorn-overlord': fandom('unicornoverlord'),
  'shattered-pixel-dungeon': fandom('pixeldungeon'),
}

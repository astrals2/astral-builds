import { load } from 'cheerio'
import { expect, test } from './fixtures'

/** What a crawler receives: it runs no scripts and keeps no cookies, so the language chosen earlier never applies. */
async function read(path: string) {
  const r = await fetch(`http://localhost:3111${path}`, { redirect: 'manual' }), $ = load(await r.text())
  const links = $('a[href]').map((_, a) => $(a).attr('href')!).get()
  return { status: r.status, headers: r.headers, $, links, title: $('title').first().text(), h1: $('h1').map((_, h) => $(h).text()).get(), description: $('meta[name=description]').attr('content') ?? '', canonical: $('link[rel=canonical]').attr('href'), robots: $('meta[name=robots]').attr('content') ?? '', languages: $('link[rel=alternate][hreflang]').length, image: $('meta[property="og:image"]').attr('content') }
}
const path = (url?: string) => url && new URL(url).pathname + new URL(url).search

const PAGES: [string, string, RegExp][] = [
  ['/', 'Astral Builds — Game Builds, Loadouts & Guides', /^Builds for the games you play$/],
  ['/games/destiny-2', 'Destiny 2 Builds & Loadouts | Astral Builds', /Destiny 2/],
  ['/games/destiny-2/builds/class/hunter', 'Destiny 2 Hunter Builds | Astral Builds', /Destiny 2 Hunter Builds/],
  ['/games/pokemon-scarlet-violet/items/gengar', 'Gengar Builds & Movesets — Pokémon Scarlet and Violet | Astral Builds', /^Gengar$/],
  ['/series/pokemon/gengar', 'Gengar Builds & Movesets — Pokémon | Astral Builds', /Gengar/],
  ['/games/warframe/items/wisp', 'Wisp Stats & Effects — Warframe | Astral Builds', /^Wisp$/],
  ['/games/warframe/items/soma-prime', 'Soma Prime Builds & Mods — Warframe | Astral Builds', /^Soma Prime$/],
  ['/games/warframe/builds/soma-prime-sustained-damage', 'Soma Prime: sustained damage — Warframe Build | Astral Builds', /^Soma Prime: sustained damage$/],
  ['/games/genshin-impact', 'Genshin Impact Builds & Gear | Astral Builds', /Genshin Impact/],
]
test('each kind of page describes itself without scripts', async () => {
  test.setTimeout(90_000)
  const seen = new Set<string>()
  for (const [p, title, h1] of PAGES) {
    const x = await read(p)
    expect.soft(x.status, p).toBe(200); expect.soft(x.title, p).toBe(title); expect.soft(x.h1, `${p} h1`).toHaveLength(1); expect.soft(x.h1[0], p).toMatch(h1)
    expect.soft(path(x.canonical), p).toBe(p); expect.soft(x.robots, p).not.toContain('noindex'); expect.soft(x.image, p).toMatch(/^https?:\/\//)
    expect.soft(x.description.length, `${p}: ${x.description}`).toBeGreaterThan(40); expect.soft(seen.has(x.description), `${p} repeats a description`).toBe(false); seen.add(x.description)
    for (const el of x.$('script[type="application/ld+json"]').toArray()) expect.soft(() => JSON.parse(x.$(el).text()), p).not.toThrow()
  }
})
test('a crawler can walk from the home page to a build', async () => {
  const has = async (from: string, to: string) => expect.soft((await read(from)).links, `${from} → ${to}`).toContain(to)
  await has('/', '/games/destiny-2'); await has('/games', '/series/pokemon'); await has('/games/destiny-2', '/games/destiny-2/builds/class/hunter')
  await has('/games/pokemon-scarlet-violet', '/series/pokemon'); await has('/series/pokemon', '/series/pokemon/gengar'); await has('/series/pokemon/gengar', '/games/pokemon-scarlet-violet/items/gengar')
  await has('/games/pokemon-scarlet-violet/items/gengar', '/series/pokemon/gengar'); await has('/games/warframe/builds/soma-prime-sustained-damage', '/games/warframe/items/soma-prime')
  const hub = await read('/games/destiny-2/builds/class/hunter'), build = hub.links.find((l) => /^\/games\/destiny-2\/builds\/[^/]+$/.test(l))!
  expect((await read(build)).links).toContain('/games/destiny-2/builds/class/hunter')
  const entity = await read('/games/pokemon-scarlet-violet/items/gengar'); expect(entity.links.some((l) => /^\/games\/pokemon-scarlet-violet\/builds\/gengar/.test(l))).toBe(true)
})
test('lists have stable addresses that a crawler can finish', async () => {
  const a = await read('/games/warframe/builds'), b = await read('/games/warframe/builds')
  expect(a.links).toEqual(b.links); expect(a.links.filter((l) => l.includes('seed='))).toEqual([]); expect(a.links).toContain('/games/warframe/builds?page=2')
  const two = await read('/games/warframe/builds?page=2'); expect(path(two.canonical)).toBe('/games/warframe/builds?page=2'); expect(two.robots).not.toContain('noindex'); expect(two.title).toContain('2')
  const ad = await read('/games/warframe/builds?utm_source=x'); expect(path(ad.canonical)).toBe('/games/warframe/builds'); expect(ad.robots).not.toContain('noindex')
  for (const p of ['/games/warframe/builds?origin=platform', '/games/warframe/items?kind=mod', '/builds?game=warframe', '/games/warframe/simulator', '/games?q=x']) { const x = await read(p); expect.soft(x.status, p).toBe(200); expect.soft(x.robots, p).toContain('noindex'); expect.soft(x.canonical, p).toBeUndefined() }
  for (const p of ['/games/warframe/builds?page=9999', '/games/warframe/items?page=9999', '/builds?page=9999']) expect.soft((await read(p)).status, p).toBe(404)
})
test('a page that does not exist says so', async () => {
  for (const p of ['/games/destiny-2/builds/nope', '/games/destiny-2/builds/class/nope', '/games/destiny-2/builds/nope/hunter', '/games/nope/builds/class/hunter', '/series/nope', '/series/pokemon/nope', '/og/warframe/nope', '/sitemaps/nope.xml', '/sitemaps/items-warframe_9.xml']) expect.soft((await read(p)).status, p).toBe(404)
})
test('only pages that are translated advertise languages', async () => {
  const hub = await read('/pt-br/games/destiny-2/builds/class/hunter'); expect(hub.languages).toBe(4); expect(path(hub.canonical)).toBe('/pt-br/games/destiny-2/builds/class/hunter')
  for (const p of ['/games/warframe/builds/soma-prime-sustained-damage', '/games/warframe/items/serration']) { const x = await read(`/pt-br${p}`); expect.soft(x.status).toBe(200); expect.soft(path(x.canonical), p).toBe(p); expect.soft(x.languages, p).toBe(0) }
})
test('every kind of address in the sitemap opens, is canonical and may be indexed', async ({ request }) => {
  test.setTimeout(120_000)
  const index = await request.get('/sitemap.xml'), files = [...(await index.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname)
  expect(index.headers()['cache-control']).toContain('s-maxage'); expect(new Set(files).size).toBe(files.length)
  const some = ['pages', 'games', 'browse', 'guides', 'builds-destiny-2', 'items-warframe', 'items-pokemon-scarlet-violet'].map((n) => `/sitemaps/${n}.xml`)
  for (const f of some) {
    expect(files).toContain(f)
    const xml = await (await request.get(f)).text(), $ = load(xml, { xml: true }), urls = $('url > loc').map((_, l) => $(l).text()).get()
    expect(urls.length, f).toBeGreaterThan(0); expect(urls.length, f).toBeLessThanOrEqual(50_000); expect(new Set(urls).size, f).toBe(urls.length)
    for (const u of [urls[0]!, urls[Math.floor(urls.length / 2)]!, urls.at(-1)!]) { const x = await read(path(u)!); expect.soft(x.status, u).toBe(200); expect.soft(path(x.canonical), u).toBe(path(u)); expect.soft(x.robots, u).not.toContain('noindex') }
  }
})
test('share pictures are cached and old addresses still lead to them', async ({ request }) => {
  const r = await request.get('/og/warframe/soma-prime-sustained-damage'); expect(r.status()).toBe(200); expect(r.headers()['content-type']).toBe('image/png'); expect(r.headers()['cache-control']).toContain('s-maxage')
  const old = await request.get('/pt-br/games/warframe/builds/soma-prime-sustained-damage/opengraph-image', { maxRedirects: 0 }); expect(old.status()).toBe(308); expect(old.headers()['location']).toMatch(/\/og\/warframe\/soma-prime-sustained-damage$/)
  expect((await request.get('/og.png')).headers()['content-type']).toBe('image/png')
})
test('private pages stay private to crawlers and visitors', async () => {
  for (const p of ['/login', '/register', '/search?q=x']) expect.soft((await read(p)).robots, p).toContain('noindex')
  for (const p of ['/admin', '/my-builds', '/settings']) expect.soft([302, 303, 307, 404], p).toContain((await read(p)).status)
  for (const p of ['/games/warframe', '/games/warframe/builds']) expect.soft((await read(p)).headers.get('set-cookie'), p).toBeNull()
})
test('new pages fit a phone @phone', async ({ page }) => {
  for (const p of ['/games/destiny-2', '/games/destiny-2/builds/class/hunter', '/games/pokemon-scarlet-violet/items/gengar', '/series/pokemon', '/es/series/pokemon/gengar']) { await page.goto(p); await page.waitForLoadState('networkidle'); expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), p).toBeLessThanOrEqual(0) }
})

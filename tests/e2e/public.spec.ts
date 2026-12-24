import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'

const BUILD = '/games/warframe/builds/soma-prime-sustained-damage'
const PAGES = ['/', '/games', '/builds', '/games/warframe', BUILD, '/games/elden-ring/simulator', '/games/monster-hunter-wilds/optimizer', '/games/warframe/compare', '/games/warframe/tier-list', '/games/warframe/items', '/games/warframe/items/serration', '/games/destiny-2/builder', '/games/path-of-exile-2', '/games/helldivers-2', '/games/genshin-impact/patches', '/games/elden-ring/guides/where-attribute-points-stop-paying', '/games/destiny-2/builds/class/hunter', '/games/pokemon-scarlet-violet/items/gengar', '/series/pokemon', '/series/pokemon/gengar', '/methodology', '/sources', '/contact', '/login', '/register', '/search?q=soma']

for (const theme of ['dark', 'light']) for (const [i, group] of [PAGES.slice(0, 11), PAGES.slice(11)].entries()) test(`accessibility, ${theme}, part ${i + 1}`, async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript((t) => localStorage.setItem('theme', t), theme)
  for (const path of group) {
    await page.goto(path); await page.waitForLoadState('networkidle')
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect.soft(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), path).toEqual([])
    expect.soft(await page.locator('h1').count(), `${path} h1`).toBe(1)
  }
})
test('no page scrolls sideways @phone', async ({ page }) => {
  test.setTimeout(90_000)
  for (const path of [...PAGES, '/pt-br', `/es${BUILD}`]) { await page.goto(path); await page.waitForLoadState('networkidle'); expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0) }
})
test('phone menu opens and leads to the games @phone', async ({ page, isMobile }) => {
  test.skip(!isMobile)
  await page.goto('/'); await page.getByRole('button', { name: 'Menu' }).click(); await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Games' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Games' })).toBeVisible()
})
test('a build explains itself', async ({ page }) => {
  await page.goto('/'); await page.getByRole('link', { name: 'See the working' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Soma Prime: sustained damage')
  await expect(page.getByText('It has not been play-tested.')).toBeVisible()
  await expect(page.getByText('Alternatives:').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Formula source' }).first()).toHaveAttribute('href', /^https:/)
})
test('the simulator shows signed changes and its link restores them', async ({ page, context }) => {
  await page.goto('/games/elden-ring/simulator?from=moonveil-level-125')
  const row = page.getByRole('row', { name: /^Attack rating/ })
  await expect(row).toContainText('0%')
  await page.getByRole('spinbutton', { name: 'Intelligence' }).fill('80')
  await expect(row).toContainText(/\+\d/)
  const now = await row.getByRole('cell').nth(1).textContent(), other = await context.newPage()
  await other.goto(page.url())
  await expect(other.getByRole('row', { name: /^Attack rating/ }).getByRole('cell').nth(1)).toHaveText(now!)
})
test('items can be chosen with the keyboard', async ({ page }) => {
  await page.goto('/games/warframe/builder')
  await page.getByRole('button', { name: /^Mod 1/ }).press('Enter')
  await page.getByPlaceholder('Filter by name or effect').fill('split chamber'); await expect(page.locator('button.choice').first()).toContainText('Split Chamber')
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: /^Mod 1 ?Split Chamber/ })).toBeVisible()
})
test('the optimizer improves a build with only owned items', async ({ page }) => {
  await page.goto('/games/warframe/optimizer')
  await page.getByLabel('Only items I own (optional)').fill('Serration\nSplit Chamber\nNot a mod')
  await expect(page.getByText('Not recognised: Not a mod')).toBeVisible()
  await page.getByRole('button', { name: 'Find the best' }).click()
  await expect(page.getByRole('heading', { name: 'Changes' })).toBeVisible()
  const list = page.locator('section', { has: page.getByRole('heading', { name: 'Changes' }) })
  await expect(list.getByRole('listitem')).toHaveCount(2); await expect(list).toContainText('Serration'); await expect(list).toContainText('Split Chamber')
})
test('builds can be compared and the address keeps the choice', async ({ page }) => {
  await page.goto('/games/warframe/compare?b=hek-burst-damage&b=nikana-prime-melee-damage')
  await expect(page.getByRole('columnheader', { name: 'Hek: burst damage' }).first()).toBeVisible()
  await page.getByLabel('Add a build').selectOption('soma-prime-starter-mods')
  await expect(page).toHaveURL(/soma-prime-starter-mods/)
})
test('search forgives typos and opens from the keyboard', async ({ page }) => {
  await page.goto('/'); await page.waitForLoadState('networkidle'); await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: /Search games/ }).fill('eldn ring')
  await expect(page.getByRole('option', { name: /Elden Ring/ }).first()).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter'); await expect(page).toHaveURL(/\/games\/elden-ring$/)
})
test('items filter and sort without JavaScript', async ({ browser }) => {
  const c = await browser.newContext({ javaScriptEnabled: false }), page = await c.newPage()
  await page.goto('/games/warframe/items?kind=mod&q=critical&sort=drain'); await expect(page.locator('tbody tr').first()).toBeVisible()
  await expect(page.locator('th[aria-sort=descending]')).toHaveCount(1); await c.close()
})
test('languages have their own addresses', async ({ page, request }) => {
  await page.goto('/pt-br/games'); await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jogos')
  await expect(page.locator('link[rel=alternate][hreflang]')).toHaveCount(4); await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/pt-br\/games$/)
  await page.getByLabel('Idioma').selectOption('es'); await expect(page).toHaveURL(/\/es\/games$/)
  const r = await request.get('/en/games', { maxRedirects: 0 }); expect(r.status()).toBe(308)
})
test('games without data say so and stay out of the index', async ({ page, request }) => {
  await page.goto('/games/deepwoken'); await expect(page.getByText('There is no data for this game yet')).toBeVisible(); await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
  const xml = await (await request.get('/sitemaps/games.xml')).text(); expect(xml).toContain('/games/warframe'); expect(xml).not.toContain('deepwoken'); expect(xml).toContain('helldivers-2')
  const index = await (await request.get('/sitemap.xml')).text(); for (const [, url] of index.matchAll(/<loc>[^<]*(\/sitemaps\/[^<]+)<\/loc>/g)) expect((await request.get(url!)).status(), url).toBe(200)
})
test('unknown pages answer 404', async ({ page }) => {
  for (const p of ['/nope', '/games/nope', '/games/warframe/items/nope', '/pt-br/nope', '/creators/nobody_here']) expect.soft((await page.goto(p))!.status(), p).toBe(404)
})
test('endpoints refuse what they should', async ({ request }) => {
  const h = (await request.get('/')).headers(); expect(h['content-security-policy']).toContain("frame-ancestors 'none'"); expect(h['x-content-type-options']).toBe('nosniff'); expect(h['x-powered-by']).toBeUndefined()
  expect((await request.get('/api/cron/ingest')).status()).toBe(401)
  expect((await request.post('/api/track', { data: { event: 'build_view', subject: 'x' }, headers: { origin: 'https://evil.example' } })).status()).toBe(403)
  expect((await request.get('/api/comments?build=1')).status()).toBe(400); expect((await request.get('/api/games/nope/data')).status()).toBe(404)
  expect((await (await request.get('/api/me')).json()).user).toBeNull()
})

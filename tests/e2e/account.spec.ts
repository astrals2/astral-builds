import { expect, PASSWORD, signIn, signUp, test } from './fixtures'

test('private pages ask for sign-in and never leave the site', async ({ page }) => {
  await page.goto('/my-builds'); await expect(page).toHaveURL(/\/login\?next=%2Fmy-builds/)
  await page.goto('/login?next=//evil.example'); await page.getByLabel('Email').fill('admin@example.test'); await page.getByLabel('Password').fill('wrong password here'); await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Email or password is not correct.')).toBeVisible()
  await page.getByLabel('Password').fill(PASSWORD); await page.getByRole('button', { name: 'Sign in' }).click(); await expect(page).toHaveURL(/localhost:3111\/$/)
})
test('a build goes from draft to published, copied, discussed and moderated', async ({ page, browser }) => {
  test.setTimeout(90_000)
  // Start signed out: the work must survive creating an account.
  await page.goto('/games/warframe/builder'); await page.getByRole('button', { name: /^Mod 1/ }).click(); await page.getByPlaceholder('Filter by name or effect').fill('serration'); await page.getByRole('button', { name: /^Serration/ }).click()
  await page.getByRole('link', { name: 'Sign in' }).last().click(); await page.getByRole('link', { name: 'Create an account' }).click(); await expect(page.getByRole('heading', { level: 1, name: 'Create account' })).toBeVisible()
  const handle = `a${Date.now().toString(36)}`
  await page.getByLabel('Email').fill(`${handle}@example.test`); await page.getByLabel('Username').fill(handle); await page.getByLabel('Password').fill(PASSWORD); await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('button', { name: /^Mod 1 ?Serration/ })).toBeVisible()
  const title = `Test build ${handle}`
  await page.getByLabel('Title').fill(title); await page.getByLabel('Guide').fill('## Use\n- <script>alert(1)</script>'); await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByText('This is a draft. Only you can see it.')).toBeVisible()
  const url = page.url(), guest = await (await browser.newContext()).newPage()
  await guest.goto(url); await expect(guest.getByRole('heading', { name: 'This build is not public' })).toBeVisible()
  const cached = async (p: string) => (await fetch(`http://localhost:3111${p}`)).headers.get('x-nextjs-cache'), listed = async () => (await (await fetch('http://localhost:3111/sitemaps/builds-warframe.xml')).text()).includes(new URL(url).pathname)
  expect((await fetch(url)).status).toBe(404); expect(await listed()).toBe(false)
  for (const p of ['/games/last-epoch', '/games/warframe/guides/which-mods-to-rank-first']) { await cached(p); expect(await cached(p), p).toBe('HIT') }
  await page.getByRole('link', { name: 'Continue editing' }).click(); await expect(page.getByLabel('Title')).toHaveValue(title); await page.getByLabel('What changed').fill('Ready'); await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(page.getByText('This is a draft. Only you can see it.')).toHaveCount(0); await expect(page.getByRole('heading', { name: 'Equipment' })).toBeVisible()
  await guest.goto(url); await expect(guest.getByRole('heading', { level: 1, name: title })).toBeVisible(); await expect(guest.getByText('<script>alert(1)</script>')).toBeVisible()
  await expect(page.getByRole('button', { name: '5 of 5' })).toHaveCount(0)
  // Publishing puts the build in the sitemap and renews the pages of its game. The other games keep their cached pages.
  expect((await fetch(url)).status).toBe(200); expect(await listed()).toBe(true); expect(await cached('/games/last-epoch')).toBe('HIT'); expect(await cached('/games/warframe/guides/which-mods-to-rank-first')).not.toBe('HIT')

  await guest.goto(`/creators/${handle}`); await expect(guest.getByRole('link', { name: title })).toBeVisible()
  const c2 = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': `10.77.${Date.now() % 250}.2` } }), other = await c2.newPage()
  await signUp(other); await other.goto(url); await other.getByRole('button', { name: 'Favourite' }).click(); await expect(other.getByRole('button', { name: 'Favourite' })).toHaveAttribute('aria-pressed', 'true')
  await other.getByRole('button', { name: '5 of 5' }).click(); await expect(other.getByRole('button', { name: '5 of 5' })).toHaveAttribute('aria-pressed', 'true')
  await other.getByLabel('Add a comment').fill('Nice and simple.'); await other.getByRole('button', { name: 'Post comment' }).click(); await expect(other.getByText('Nice and simple.')).toBeVisible()
  await other.getByRole('button', { name: 'Report', exact: true }).first().click(); await other.getByLabel('Details').fill(`Please check ${handle}`); await other.getByRole('button', { name: 'Send' }).click(); await expect(other.getByText('Sent. A moderator will read it.')).toBeVisible()
  await other.goto('/favorites'); await expect(other.getByRole('link', { name: title })).toBeVisible()
  await other.goto('/collections'); await other.getByLabel('New collection').fill('Mine'); await other.getByRole('button', { name: 'Create', exact: true }).click(); await expect(other.getByRole('link', { name: 'Mine' })).toBeVisible()
  await other.goto(url); await other.getByRole('button', { name: 'Collect' }).click(); await other.getByLabel('Mine').click(); await expect(other.getByLabel('Mine')).toBeChecked(); await other.keyboard.press('Escape')
  await other.getByRole('button', { name: 'Copy and edit' }).click(); await expect(other.getByLabel('Title')).toHaveValue(`${title} (copy)`)
  expect((await other.goto('/admin'))!.status()).toBe(404)

  await page.goto('/notifications'); await expect(page.getByText('commented on your build')).toBeVisible()

  const c3 = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': `10.78.${Date.now() % 250}.3` } }), mod = await c3.newPage()
  await signIn(mod, 'admin@example.test'); await mod.goto('/moderation')
  const report = mod.getByRole('listitem').filter({ hasText: `Please check ${handle}` }); await expect(report).toBeVisible(); await report.getByRole('button', { name: 'Close report' }).click(); await expect(report).toHaveCount(0)
  await mod.goto(url); await mod.getByRole('button', { name: 'Hide', exact: true }).click(); await mod.getByLabel('Reason, sent to the author').fill('Test'); await mod.getByRole('button', { name: 'Hide build' }).click(); await expect(mod).toHaveURL(/moderation/)
  await guest.goto(url); await expect(guest.getByRole('heading', { name: 'This build is not public' })).toBeVisible()
  await guest.goto(`/creators/${handle}`); await expect(guest.getByRole('heading', { level: 1 })).toBeVisible(); await expect(guest.getByText(title)).toHaveCount(0)
  await mod.goto('/admin'); await expect(mod.getByRole('cell', { name: 'build.hide' }).first()).toBeVisible()
})
test('a slow connection never sends a signed-in person to sign in again', async ({ page }) => {
  await signUp(page)
  await page.route('**/api/me', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue() })
  await page.goto('/games/warframe/builds/soma-prime-sustained-damage'); await page.getByRole('button', { name: 'Collect' }).click()
  await expect(page.getByRole('dialog', { name: 'Add to a collection' })).toBeVisible()
})
test('people can export and erase their account', async ({ page }) => {
  const handle = await signUp(page), data = await (await page.request.get('/api/me?export=1')).json()
  expect(data.profile[0].handle).toBe(handle); expect(JSON.stringify(data)).not.toContain('scrypt')
  await page.goto('/settings'); await page.getByLabel('Name').fill('New name'); await page.getByRole('button', { name: 'Save profile' }).click(); await expect(page.getByText('Saved.')).toBeVisible()
  await page.getByLabel('Type your password to confirm').fill(PASSWORD); await page.getByRole('button', { name: 'Delete my account' }).click(); await expect(page).toHaveURL(/localhost:3111\/$/)
  expect((await page.goto(`/creators/${handle}`))!.status()).toBe(404)
})
test('a draft can be deleted, and older builds stay reachable', async ({ page }) => {
  await signIn(page, 'admin@example.test')
  await expect(page.locator('tbody tr')).toHaveCount(30); await page.getByRole('link', { name: 'Next' }).click(); await expect(page).toHaveURL(/page=2/)
  const oldest = page.locator('tbody tr').last().getByRole('link').first(), title = (await oldest.textContent())!
  await oldest.click(); await page.getByRole('button', { name: 'Delete', exact: true }).click(); await page.getByRole('button', { name: 'Delete build' }).click()
  await expect(page).toHaveURL(/\/my-builds$/); await page.goto('/my-builds?page=2'); await expect(page.getByRole('link', { name: title, exact: true })).toHaveCount(0)
})
test('an administrator can upload a dataset larger than a megabyte', async ({ page }) => {
  await signIn(page, 'admin@example.test'); await page.goto('/admin')
  await page.locator('input[type=file]').setInputFiles('data/games/monster-hunter-wilds.json')
  const form = page.locator('form', { has: page.locator('input[type=file]') }); await form.getByRole('button', { name: 'Import' }).click()
  await expect(form.getByRole('status')).toHaveText('Done.', { timeout: 20_000 })
})

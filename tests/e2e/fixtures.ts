import { test as base, expect, type Page } from '@playwright/test'
let n = 0
/** Each test looks like a different visitor, so rate limits meant for one person do not add up across tests. */
export const test = base.extend<{ errors: string[] }>({
  context: async ({ context }, provide, info) => { await context.setExtraHTTPHeaders({ 'x-real-ip': `10.${info.workerIndex}.${Date.now() % 250}.${n++}` }); await provide(context) },
  errors: [async ({ page }, provide) => { const list: string[] = []; page.on('pageerror', (e) => list.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/status of 40[14]/.test(m.text())) list.push(m.text()) }); await provide(list); expect(list, 'browser errors').toEqual([]) }, { auto: true }],
})
export { expect }
export const PASSWORD = 'correct horse battery'
export async function signUp(page: Page) {
  const handle = `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  await page.goto('/register')
  await page.getByLabel('Email').fill(`${handle}@example.test`); await page.getByLabel('Username').fill(handle); await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/my-builds$/)
  return handle
}
export async function signIn(page: Page, email: string) {
  await page.goto('/login'); await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill(PASSWORD); await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/my-builds$/)
}

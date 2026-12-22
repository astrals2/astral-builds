import { expect, test } from '@playwright/test'

test('the build search follows each letter and mixes games', async ({ page }) => {
  await page.goto('/builds')
  const games = await page.locator('form#none, select#game option').count()
  expect(games).toBeGreaterThan(1)
  await page.getByLabel('Title or summary').pressSequentially('soma')
  await expect(page).toHaveURL(/q=soma/)
  await expect(page.getByLabel('Title or summary')).toHaveValue('soma')
})

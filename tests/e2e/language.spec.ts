import { expect, test } from '@playwright/test'

test('the chosen language holds on addresses without it, and English can be chosen back', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Language').selectOption('pt-br')
  await expect(page).toHaveURL(/\/pt-br$/)
  await page.goto('/builds')
  await expect(page).toHaveURL(/\/pt-br\/builds$/)
  await page.getByLabel('Idioma').selectOption('en')
  await expect(page).toHaveURL(/3111\/builds$/)
  await page.goto('/games')
  await expect(page).toHaveURL(/3111\/games$/)
})

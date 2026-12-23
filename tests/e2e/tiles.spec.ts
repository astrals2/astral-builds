import { expect, test } from '@playwright/test'

test('a filled equipment tile gives its text most of the tile', async ({ page }) => {
  await page.goto('/games/warframe/builder')
  await page.getByRole('button', { name: /^Mod 1/ }).click()
  await page.getByPlaceholder('Filter by name or effect').fill('serration')
  await page.getByRole('button', { name: /^Serration/ }).click()
  // The loadout layout is chosen by game; its rules are checked on a real tile.
  const share = await page.locator('[data-layout]').first().evaluate((root) => {
    root.setAttribute('data-layout', 'loadout')
    const tile = [...root.querySelectorAll<HTMLElement>('.socket')].find((s) => s.textContent!.includes('Serration'))!
    return tile.querySelector<HTMLElement>('strong')!.parentElement!.offsetWidth / tile.offsetWidth
  })
  expect(share).toBeGreaterThan(0.6)
})

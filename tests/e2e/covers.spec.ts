import { expect, test } from '@playwright/test'

test('game cards in one row line up, however long the title', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 })
  await page.goto('/games')
  const crooked = await page.locator('.rack').evaluateAll((racks) => racks.flatMap((rack) => {
    const rows = new Map<number, string[]>()
    for (const card of rack.querySelectorAll<HTMLElement>(':scope > li')) {
      // Layout offsets, so the entrance animation does not count.
      const marks = [card.offsetHeight, ...[...card.querySelectorAll<HTMLElement>('.cover-info > :not(h3)')].map((e) => e.offsetTop)].join()
      rows.set(card.offsetTop, [...(rows.get(card.offsetTop) ?? []), marks])
    }
    return [...rows.values()].filter((row) => new Set(row).size > 1)
  }))
  expect(crooked).toEqual([])
})

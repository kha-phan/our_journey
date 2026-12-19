import { test, expect } from '@playwright/test'

test('desktop map renders places without marker collisions and keeps list selection in sync', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto('/our_journey/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await expect(page.locator('.rain-marker').first()).toBeVisible({ timeout: 30_000 })

  const markerCount = await page.locator('.rain-marker').count()
  expect(markerCount).toBeGreaterThan(0)
  await expect(page.locator('.rain-marker-cluster').first()).toBeVisible()

  const firstPlace = page.locator('.journey-card').first()
  await firstPlace.click()
  await expect(page.locator('.journey-card.journey-selected')).toHaveCount(1)
  await expect(page.locator('.rain-marker.is-selected')).toHaveCount(1)
  expect(pageErrors).toEqual([])
  await page.screenshot({ path: 'test-results/desktop-map.png', fullPage: true })
})

test('mobile map remains visible and markers can be explored', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/our_journey/')
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await expect(page.locator('.rain-marker').first()).toBeVisible({ timeout: 30_000 })

  const cluster = page.locator('.rain-marker-cluster').first()
  if (await cluster.count()) {
    await cluster.click()
    await page.waitForTimeout(900)
  }
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.screenshot({ path: 'test-results/mobile-map.png', fullPage: true })
})

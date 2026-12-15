import { test, expect } from '../fixtures/portal'

test('导航断点、主题持久化和系统主题响应', async ({ page, viewport, calls }, info) => {
  const width = viewport!.width
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '热词榜' })).toBeVisible()
  expect(calls).toContain('GET /config/public')
  await expect(page.locator('#bottom')).toBeVisible({ visible: width <= 980 })
  await expect(page.locator('#top nav')).toBeVisible({ visible: width > 980 })
  const html = page.locator('html')
  for (const [mode, label] of [
    ['dark', '暗色'],
    ['light', '亮色'],
    ['system', '跟随系统'],
  ]) {
    await page.getByRole('button', { name: /主题切换/ }).click()
    await page.getByRole('button', { name: label, exact: true }).click()
    await page.reload()
    await expect(page.locator('.hot')).toBeVisible()
    await expect(html).toHaveAttribute('data-mode', mode)
    await expect(html).toHaveAttribute('data-theme', mode === 'dark' ? 'dark' : 'light')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  if (width === 375 || width === 1440) {
    await page.screenshot({ path: info.outputPath('home-' + width + '.png'), animations: 'disabled' })
  }
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(html).toHaveAttribute('data-theme', 'dark')
})

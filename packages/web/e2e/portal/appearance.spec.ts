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

test('补充断点在三档主题下保留导航、搜索和无横向溢出', async ({ page, viewport, calls }) => {
  const widths = new Map([
    [320, 390],
    [375, 767],
    [980, 768],
    [981, 957],
    [1440, 1280],
  ])
  const width = widths.get(viewport!.width)!
  await page.goto('/search?keyword=layout')
  for (const target of width === 1280 ? [width, 1024] : [width]) {
    await page.setViewportSize({ width: target, height: 850 })
    for (const label of ['暗色', '亮色', '跟随系统']) {
      await page.getByRole('button', { name: /主题切换/ }).click()
      await page.getByRole('button', { name: label, exact: true }).click()
      await expect(page.locator('#bottom')).toBeVisible({ visible: target <= 980 })
      await expect(page.locator('.find input')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  }
  expect(calls).toContain('GET /search')
})

test('首页热词只向下展开，标题、搜索框、按钮和已有热词不移动', async ({ page, calls }) => {
  await page.route('**/api/search/hot-keywords*', (r) =>
    r.fulfill({
      json: {
        items: Array.from({ length: 12 }, (_, i) => '示例热词' + (i + 1)),
      },
    }),
  )
  await page.goto('/')
  const more = page.locator('.more-words')
  const words = page.locator('.words button')
  await expect(words).toHaveCount(8)
  await page.evaluate(() => document.fonts.ready)
  const positions = () =>
    page
      .locator('.orbit-title, .space .bar, .more-words, .words button:nth-child(-n+8), .orbits')
      .evaluateAll((elements) =>
        elements.map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect()
          return [x, y, width, height]
        }),
      )
  const initial = await positions()
  await more.click()
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  await expect(words).toHaveCount(12)
  expect(await positions()).toEqual(initial)
  await more.click()
  await expect(words).toHaveCount(8)
  expect(await positions()).toEqual(initial)
  expect(calls).toContain('GET /config/public')
})

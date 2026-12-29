import { test, expect } from '../fixtures/portal'

test('手机搜索栏紧贴导航，其他页面和宽屏搜索保留统一间距', async ({ page, calls, viewport }) => {
  const gap = viewport!.width <= 980 ? 8 : 14
  for (const [path, selector] of [
    ['/tools', '.library'],
    ['/github?view=list', '.github'],
    ['/account', '.account'],
    ['/search?keyword=layout', '.results'],
    ['/resource/low', '.resource-wrap'],
  ]) {
    await page.goto(path)
    if (path === '/tools') {
      const intro = page.locator('.library-intro')
      await expect(intro).toBeVisible()
      const title = (await page.locator('.library h1').boundingBox())!
      const box = (await intro.boundingBox())!
      if (viewport!.width <= 720) expect(box.y).toBeGreaterThan(title.y + title.height)
      else expect(box.x).toBeGreaterThan(title.x + title.width)
    }
    const distance = await page.locator(selector).evaluate((el) => {
      const header = document.querySelector('#top')!.getBoundingClientRect()
      return el.getBoundingClientRect().top + parseFloat(getComputedStyle(el).paddingTop) - header.bottom
    })
    const flushSearch = selector === '.results' && viewport!.width <= 720
    expect(distance, path).toBeCloseTo(flushSearch ? 0 : gap, 0)
  }
  expect(calls).toContain('GET /resource/low')
})

import { test, expect } from '../fixtures/portal'
import { fixture, capture } from '../fixtures/site'
test('前两张直接可见，滚轮连续浏览，回看和窗口切换不会重复加载', async ({ page, calls }, info) => {
  const { state } = await fixture(page, 20)
  await page.goto('/')
  const rail = page.locator('.qr-rail')
  const list = rail.locator('.codes')
  const items = rail.locator('figure')
  await expect(items).toHaveCount(20)
  await expect(rail.locator('button')).toHaveCount(0)
  await expect(rail.locator('img')).toHaveCount(2)
  await expect.poll(() => state.reads).toBe(2)
  await expect(page.getByRole('contentinfo').getByRole('link', { name: '意见反馈' })).toHaveCount(0)
  await list.scrollIntoViewIfNeeded()
  await expect(items.nth(1)).toBeInViewport({ ratio: 0.99 })
  await capture(page, info, 'channels')
  await list.hover()
  await page.mouse.wheel(0, 80)
  await expect.poll(() => list.evaluate((el) => el.scrollLeft + el.scrollTop)).toBeGreaterThan(0)
  await expect(rail.getByRole('img', { name: '盘觅社区' })).toHaveCount(1)
  await list.focus()
  await list.press(page.viewportSize()!.width >= 1100 ? 'ArrowDown' : 'ArrowRight')
  await expect.poll(() => list.evaluate((el) => el.scrollLeft + el.scrollTop)).toBeGreaterThan(80)
  await items.last().scrollIntoViewIfNeeded()
  await expect(rail.getByRole('img', { name: '入口 20' })).toBeInViewport({ ratio: 0.99 })
  await expect(list).not.toHaveClass(/after/)
  await items.first().scrollIntoViewIfNeeded()
  await expect(list).not.toHaveClass(/before/)
  const reads = state.reads
  for (const [width, height] of [
    [1099, 850],
    [1100, 620],
    [1440, 900],
    [1440, 500],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    const side = width >= 1100 && height >= 620
    await expect(rail).toHaveCSS('position', side ? 'fixed' : 'static')
    if (side)
      expect(
        await rail.evaluate(
          (el) =>
            el.getBoundingClientRect().left -
            document.querySelector('.explore')!.getBoundingClientRect().right,
        ),
      ).toBeGreaterThan(8)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  expect(state.reads).toBe(reads)
  expect(calls.some((x) => x.includes('login'))).toBe(false)
})
test('三张可连续滚动到末项，两张时无滚动条和额外焦点', async ({ page, calls }, info) => {
  const { state } = await fixture(page, 3)
  state.site.qrCodes.forEach((code) => (code.description = ''))
  await page.goto('/')
  const rail = page.locator('.qr-rail')
  const list = rail.locator('.codes')
  if (page.viewportSize()!.width >= 1100) {
    await expect(rail.locator('h3')).toHaveCount(3)
    const gaps = await rail.evaluate((el) => {
      const top = el.getBoundingClientRect().top
      const bottom = el.getBoundingClientRect().bottom
      const imgs = el.querySelectorAll('img')
      const names = el.querySelectorAll('h3')
      return [
        imgs[0].getBoundingClientRect().top - top,
        imgs[1].getBoundingClientRect().top - names[0].getBoundingClientRect().bottom,
        bottom - names[1].getBoundingClientRect().bottom,
      ]
    })
    expect(Math.max(...gaps)).toBeLessThanOrEqual(20)
  }
  await expect(list).toHaveCSS('scrollbar-width', 'none')
  await list.scrollIntoViewIfNeeded()
  await rail.locator('figure').last().scrollIntoViewIfNeeded()
  await expect(rail.getByRole('img', { name: '盘觅社区' })).toBeInViewport({ ratio: 0.99 })
  await expect(list).not.toHaveClass(/after/)
  await expect
    .poll(() =>
      rail
        .locator('img')
        .last()
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0)
  await rail.screenshot({ path: info.outputPath('scroll-end.png') })
  state.site.qrCodes.pop()
  await page.reload()
  await expect(rail.locator('img')).toHaveCount(2)
  await expect(list).not.toHaveAttribute('tabindex', '0')
  await expect(rail.locator('button')).toHaveCount(0)
})

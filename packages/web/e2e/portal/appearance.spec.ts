import { test, expect } from '../fixtures/portal'

test.describe('移动端点击反馈', () => {
  test.use({ isMobile: true, hasTouch: true, reducedMotion: 'reduce' })

  test('从首页到资源详情，轻点不变底色，选中项仍有标记', async ({ page, calls, viewport }) => {
    test.skip(viewport!.width > 720)
    await page.goto('/')
    const tap = async (selector: string) => {
      const target = page.locator(selector).first()
      await expect(target).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)')
      // 在事件到达业务处理器前取色，排除后续选中、弹窗关闭和页面跳转。
      const sample = await target.evaluateHandle((el) => {
        const read = () => {
          const style = getComputedStyle(el)
          const row = getComputedStyle(el, '::before')
          return [style.backgroundColor, style.backgroundImage, style.filter, row.backgroundColor]
        }
        const before = read()
        let pressed: string[] = []
        el.addEventListener('click', () => (pressed = read()), { capture: true, once: true })
        return () => ({ before, pressed })
      })
      await target.tap()
      const { before, pressed } = await sample.evaluate((read) => read())
      expect(pressed, selector).toEqual(before)
    }
    await tap('.questions summary')
    await expect(page.locator('.questions details').first()).toHaveAttribute('open', '')
    await tap('.shortcuts .start')
    await tap('.site-dialog .plain')
    await expect(page.locator('.site-dialog')).toBeHidden()
    await tap('.shortcuts .start')
    await tap('.topics button[aria-pressed="false"]')
    await expect(page.locator('.topics button[aria-pressed="true"]')).not.toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)',
    )
    await tap('.example')
    await tap('article.result')
    await expect(page).toHaveURL(/resource\/alpha$/)
    await page.locator('.return').tap()
    await expect(page.locator('.result-title').first()).toBeFocused()
    await expect(page.locator('article.result').first()).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)',
      { pseudo: 'before' },
    )
    expect(calls).toContain('GET /search')
  })
})

test('工具库连续切换主题时保持原来的滚动位置', async ({ page, calls }) => {
  await page.goto('/tools')
  const opener = page.getByRole('button', { name: /主题切换/ })
  await expect(opener).toBeVisible()
  for (const label of ['亮色', '暗色', '跟随系统']) {
    await opener.click()
    await page.getByRole('button', { name: label, exact: true }).click()
    await expect(page.locator('#panel')).toHaveCount(0)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  }
  expect(calls).toContain('GET /config/public')
})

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
    // 回页头之前排队的 scroll 事件不应关闭刚打开的面板。
    await page.evaluate(() => window.dispatchEvent(new Event('scroll')))
    const panel = await page.locator('#panel').boundingBox()
    if (width <= 980) await expect(page.locator('#panel button').first()).toHaveCSS('min-height', '44px')
    const icons = await page
      .locator('#panel button svg:first-child')
      .evaluateAll((list) => list.map((icon) => icon.getBoundingClientRect().x))
    expect(new Set(icons).size).toBe(1)
    expect(panel!.width).toBeLessThanOrEqual(170)
    expect(panel!.x).toBeGreaterThanOrEqual(0)
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(width)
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

test('少量热词直接居中展示，点击标签可发起搜索', async ({ page, calls }) => {
  const items = Array.from({ length: 12 }, (_, i) => '热词' + (i + 1))
  await page.route('**/api/search/hot-keywords*', (route) => route.fulfill({ json: { items } }))
  await page.goto('/')
  const words = page.locator('.words button')
  await expect(words).toHaveText(items)
  await expect(page.locator('.more-words')).toHaveCount(0)
  await expect(page.locator('.space .words')).toHaveCSS('justify-content', 'center')
  await words.last().click()
  await expect(page.getByRole('combobox', { name: '搜索资料' })).toHaveValue('热词12')
  await expect.poll(() => calls.includes('GET /search')).toBe(true)
})

test('首页展示全部热词，长词单行省略并按完整关键词搜索', async ({ page, calls }) => {
  const items = Array.from({ length: 20 }, (_, i) =>
    i === 19 ? '长热词'.repeat(16) : '示例热词' + (i + 1),
  )
  await page.route('**/api/search/hot-keywords*', (r) => r.fulfill({ json: { items } }))
  await page.goto('/')
  const words = page.locator('.words button')
  await expect(words).toHaveText(items)
  await expect(page.locator('.more-words')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  const label = words.last().locator('span')
  await expect(label).toHaveCSS('white-space', 'nowrap')
  await expect(label).toHaveCSS('text-overflow', 'ellipsis')
  expect(await label.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  const width = await label.evaluate((el) => el.clientWidth / parseFloat(getComputedStyle(el).fontSize))
  expect(width).toBeLessThanOrEqual(page.viewportSize()!.width <= 720 ? 7 : 8)
  expect((await words.last().boundingBox())!.height).toBe((await words.first().boundingBox())!.height)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(calls).toContain('GET /config/public')
  await words.last().click()
  await expect(page.getByRole('combobox', { name: '搜索资料' })).toHaveValue(items[19])
  await expect.poll(() => calls.includes('GET /search')).toBe(true)
})

test('首页公告可关闭、跨刷新记忆，另一标签页发布新公告后自动展示且不移动搜索框', async ({
  page,
  calls,
}) => {
  let notice = {
    id: 'b',
    publishedAt: '2026-12-20T09:00:00.000Z',
    title: '第一条',
    body: '完整公告正文',
  }
  await page.route('**/api/notices/latest', (r) => r.fulfill({ json: { notice } }))
  await page.goto('/')
  const bar = page.getByRole('complementary', { name: '最新公告' })
  await expect(bar).toContainText('第一条')
  const search = page.locator('.space .bar')
  const before = await search.boundingBox()
  await page.getByRole('button', { name: '关闭公告', exact: true }).click()
  await expect(bar).toHaveCount(0)
  expect(await search.boundingBox()).toEqual(before)
  await page.reload()
  await expect(page.locator('#firstTip')).toBeVisible()
  await expect(bar).toHaveCount(0)
  notice = { ...notice, id: 'a', title: '新的公告'.repeat(18), publishedAt: '2026-12-20T09:10:00.000Z' }
  await page.evaluate(() =>
    window.dispatchEvent(new StorageEvent('storage', { key: 'panmi-notices-updated' })),
  )
  await expect(bar).toContainText(notice.title)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await bar.locator('.preview').click()
  await expect(page.getByRole('dialog')).toContainText('完整公告正文')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(bar.locator('.preview')).toBeFocused()
  await bar.locator('.preview').click()
  await page.getByRole('button', { name: '知道了' }).click()
  await expect(bar).toHaveCount(0)
  await page.getByRole('navigation').getByText('工具库').click()
  await expect(page.getByRole('heading', { name: '工具库' })).toBeVisible()
  notice = { ...notice, id: 'c', title: '回到首页的新公告', publishedAt: '2026-12-20T09:15:00.000Z' }
  await page.getByRole('navigation').getByText('搜索', { exact: true }).click()
  await expect(bar).toContainText(notice.title)
  expect(calls.filter((c) => c.startsWith('PUT'))).toEqual([])
})

test('门户列表与菜单悬停后两端留白且不挤动内容', async ({ page, calls, viewport }) => {
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'reader', nickname: '读者', role: 'user' } }),
  )
  await page.emulateMedia({ colorScheme: viewport!.width < 980 ? 'dark' : 'light' })
  const check = async (selector: string, min: number) => {
    const el = page.locator(selector).first()
    await expect(el).toBeVisible()
    await el.scrollIntoViewIfNeeded()
    const before = await el.boundingBox()
    await el.hover()
    const padding = await el.evaluate((node) => {
      const css = getComputedStyle(node)
      return Math.min(parseFloat(css.paddingInlineStart), parseFloat(css.paddingInlineEnd))
    })
    expect(padding, selector).toBeGreaterThanOrEqual(min)
    expect(await el.boundingBox(), selector).toEqual(before)
  }
  await page.goto('/')
  await page.getByRole('combobox', { name: '搜索资料' }).fill('教程')
  await check('.suggest-item', 12)
  await page.goto('/search?keyword=教程')
  await check('.result', 12)
  await page.goto('/tools')
  await check('.category-list button', 10)
  await check('.tool-card', 12)
  await page.goto('/faq')
  if (viewport!.width <= 720) {
    await check('.phone-topics .mobile-picker', 6)
    await page.locator('.phone-topics .mobile-picker').click()
    await check('.picker-options button', 6)
    await page.keyboard.press('Escape')
  } else await check('.faq-page .categories button', 6)
  await page.getByRole('button', { name: '消息', exact: true }).click()
  await check('.inbox details', 12)
  expect(calls).toContain('GET /messages')
})

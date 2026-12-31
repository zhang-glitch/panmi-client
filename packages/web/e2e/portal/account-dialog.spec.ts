import { test, expect } from '../fixtures/portal'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

test('操作按钮反馈一致，原生和组件弹窗开关不移动背景', async ({ page, calls }) => {
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'reader', nickname: '读者', role: 'admin' } }),
  )
  const items = Array.from({ length: 14 }, (_, i) => ({
    id: String(i),
    name: '配色助手' + i,
    url: 'https://example.test/design',
    category: 'design',
    tags: ['设计'],
  }))
  await page.route('**/api/tools/favorites*', (r) => r.fulfill({ json: { items } }))
  await page.goto('/account?tab=favorites')
  const phone = page.viewportSize()!.width <= 720
  await expect(page.locator('.tool-card')).toHaveCount(items.length)
  await expect(page.locator('.account-content > h2')).toHaveCount(0)
  await page.evaluate(() => window.scrollTo(0, 40))
  const root = page.locator('html')
  const unlocked = await root.evaluate((el) => getComputedStyle(el).overflowY)
  for (const name of ['输入兑换码', '发布工具', '查看工具详情 配色助手0']) {
    const details = name.startsWith('查看')
    if (phone && name === '输入兑换码') await page.goto('/account')
    if (phone && details) await page.goto('/account?tab=favorites')
    const wallet = page.locator(phone && details ? '.account-content' : '.balance-card')
    await expect(wallet).toBeVisible()
    const trigger = page.getByRole('button', { name, exact: true })
    await trigger.hover()
    if (!details) {
      await expect(trigger).toHaveCSS('filter', 'brightness(0.95)')
      await expect(trigger).toHaveCSS('translate', '0px -1px')
    }
    const before = await wallet.boundingBox()
    await trigger.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(root).toHaveCSS('overflow-y', 'hidden')
    expect(await wallet.boundingBox()).toEqual(before)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(root).toHaveCSS('overflow-y', unlocked)
    await expect(trigger).toBeFocused()
    expect(await wallet.boundingBox()).toEqual(before)
  }
  expect(calls).toContain('GET /points/balance')
})

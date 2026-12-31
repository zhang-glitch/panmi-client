import type { Locator } from '@playwright/test'
import { test, expect } from '../fixtures/portal'

async function expectCentered(items: Locator, count: number) {
  await expect(items).toHaveCount(count)
  const centers = await items.evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect()
      return rect.y + rect.height / 2
    }),
  )
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(1)
}

test.beforeEach(async ({ page, calls }) => {
  test.skip(page.viewportSize()!.width > 720, '手机布局')
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'test-reader', nickname: '读者', role: 'user' } }),
  )
})

test('手机个人中心按需加载记录，返回概览后仍可进入其他栏目', async ({ page, calls }) => {
  await page.goto('/account')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(button('已解锁资源')).toBeVisible()
  expect(calls).not.toContain('GET /resources/unlocked')
  await button('我的收藏（工具）').click()
  await expect(page.locator('.tool-card')).toContainText('图像编辑')
  await expect(page.locator('.account-identity')).toBeHidden()
  await page.goBack()
  await button('已解锁资源').click()
  await expect(page.getByText('还没有解锁过资源', { exact: false })).toBeVisible()
  await button('返回个人中心').click()
  await button('积分流水').click()
  await expect(page.locator('.balance-value')).toHaveText('4')
  await expect(page.getByText('暂无积分流水')).toBeVisible()
})

test('手机筛选关闭不改变结果，应用后可逐项清除', async ({ page, calls }) => {
  await page.goto('/tools')
  const filters = page.getByRole('button', { name: '筛选排序' })
  const sheet = page.getByRole('dialog', { name: '筛选排序' })
  await expect(page.locator('.tool-card')).toBeVisible()
  await expectCentered(page.locator('.tool-card .tool-heading > *'), 3)
  await filters.click()
  const tag = sheet.getByText('#设计')
  const size = await tag.boundingBox()
  await tag.click()
  await expect(tag).toHaveAttribute('aria-pressed', 'true')
  await expect(tag).toHaveCSS('box-shadow', /inset/)
  await expect(sheet.locator('[aria-pressed] svg')).toHaveCount(0)
  expect(await tag.boundingBox()).toEqual(size)
  const actions = sheet.locator('.filter-confirm button')
  for (const button of await actions.all()) {
    await expect(button).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(button).toHaveCSS('height', '44px')
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('.tool-card')).toBeVisible()
  expect(calls.filter((c) => c === 'GET /tools')).toHaveLength(1)
  await filters.click()
  await sheet.getByText('#设计').click()
  await sheet.getByText('应用筛选').click()
  await expect(page.locator('.catalog-empty')).toBeVisible()
  await page.locator('.active-options button').click()
  await expect(page.locator('.tool-card')).toBeVisible()
})

test('手机从设置阅读问答后返回同一栏目，个人卡片在栏目列表上方', async ({ page, calls }) => {
  await page.goto('/account')
  const profile = page.locator('.account-identity')
  await expect(profile.locator('.balance-value')).toHaveText('4')
  const wallet = await page.locator('.balance-card').boundingBox()
  const tabs = await page.locator('.account-tabs').boundingBox()
  expect(wallet!.y + wallet!.height).toBeLessThan(tabs!.y)
  await page.getByRole('button', { name: '设置', exact: true }).click()
  await page.locator('.settings-links').getByRole('button', { name: '关于我们', exact: true }).click()
  const about = page.locator('.settings-links dialog[open]')
  await expectCentered(about.locator('.dialoghead > *'), 2)
  await about.getByRole('button', { name: '关闭' }).click()
  await page.locator('.settings-links').getByRole('link', { name: '常见问题' }).click()
  await page.getByRole('button', { name: '返回设置' }).click()
  await expect(page.locator('.account-settings')).toBeVisible()
  expect(calls).toContain('GET /config/public')
})

import { config, expect, test } from '../fixtures/portal'
import { choose } from '../fixtures/fields'
import { online } from '../../tests/fixtures/moderation'

test('筛选分类后直接发布，同时更新分类总数与筛选结果', async ({ page, calls }) => {
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 'admin', nickname: '管理员', role: 'admin' } }),
  )
  const tool = { ...online, id: 'new', category: 'design', isFavorite: false, submitterName: '管理员' }
  let published = false
  await page.route('**/api/tools*', (route) => {
    const request = route.request()
    if (request.method() === 'POST') {
      published = true
      return route.fulfill({
        json: { id: tool.id, status: 'approved', approved: tool, revision: 0, visible: true },
      })
    }
    const preview = new URL(request.url()).searchParams.has('preview')
    const items = published ? [tool] : []
    return route.fulfill({
      json: {
        items,
        total: items.length,
        groups: preview ? [{ category: 'design', total: items.length }] : undefined,
      },
    })
  })
  await page.goto('/tools')
  const category = page.locator('.category-list button[aria-label="设计"]')
  await expect(category.locator('small')).toHaveText('0')
  await category.click()
  await expect(page.locator('.catalog-empty')).toContainText('「设计」')
  await page.getByRole('button', { name: '发布工具', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '发布工具' })
  await dialog.getByLabel('工具名称').fill(tool.name)
  await choose(page, '分类', 'design')
  await dialog.getByLabel('工具网址').fill(tool.url)
  await dialog.getByLabel('简介').fill(tool.description)
  await dialog.getByRole('button', { name: '直接发布' }).click()
  await expect(page.getByRole('link', { name: tool.name })).toBeVisible()
  await expect(category).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.category-list small')).toHaveText(['1', '1'])
  expect(calls).toContain('GET /config/public')
})

test('未开放分类时，个人中心保留历史投稿和积分操作，隐藏新建入口', async ({ page, calls }) => {
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 'reader', nickname: '读者', role: 'user' } }),
  )
  await page.route('**/api/config/public', (route) =>
    route.fulfill({ json: { ...config, tools: { ...config.tools, categories: [] } } }),
  )
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/account?tab=submissions')
  const phone = page.viewportSize()!.width <= 720
  if (phone) {
    await expect(page.getByRole('region', { name: '我提交的工具' })).toBeVisible()
    await page.getByRole('button', { name: '返回个人中心' }).click()
  } else {
    await expect(page.getByRole('button', { name: '我提交的工具' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  }
  await expect(page.getByRole('button', { name: '输入兑换码' })).toBeVisible()
  await expect(page.getByRole('button', { name: '提交工具', exact: true })).toHaveCount(0)
  await expect.poll(() => calls.includes('GET /tools/mine')).toBe(true)
})

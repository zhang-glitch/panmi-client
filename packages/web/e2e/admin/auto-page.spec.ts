import { expect, test } from '../fixtures/portal'
import { online, reviewItem } from '../../tests/fixtures/moderation'
import { toolConfig, trend } from '../../tests/fixtures/admin'

test('仓库内容维护首屏错误使用图标重试按钮，成功后隐藏提示', async ({ page, calls }, info) => {
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '管理员', role: 'admin' } }),
  )
  await page.route('**/api/admin/config/tool_config', (r) =>
    r.fulfill({ json: toolConfig, headers: { ETag: '"1"' } }),
  )
  let count = 0
  await page.route('**/api/admin/github/' + trend.id + '/content*', (r) => {
    if (!count++) return r.fulfill({ status: 503, json: { message: '服务暂时不可用，请稍后重试' } })
    return r.fulfill({ json: { items: [{ repoId: 1, fullName: 'demo/tools', revision: 1 }] } })
  })
  await page.goto('/admin/rankings')
  await page.getByRole('button', { name: '内容维护' }).first().click()
  const dialog = page.getByRole('dialog', { name: '仓库内容维护' })
  const retry = dialog.getByRole('button', { name: '重试' })
  const hint = dialog.locator('.retry-note [role=alert]')
  await expect(hint).toHaveText('服务暂时不可用')
  await expect(retry).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(retry).toHaveCSS('box-shadow', 'none')
  await expect(retry.locator('svg')).toHaveCount(1)
  const box = (await retry.boundingBox())!
  const text = (await hint.boundingBox())!
  expect(Math.min(box.height, box.width)).toBeGreaterThanOrEqual(
    page.viewportSize()!.width <= 720 ? 44 : 36,
  )
  expect(Math.abs(box.y + box.height / 2 - text.y - text.height / 2)).toBeLessThan(1)
  await page.screenshot({ path: info.outputPath('repo-retry.png'), animations: 'disabled' })
  await retry.click()
  await expect(dialog.locator('.repo-entry')).toContainText('demo/tools')
  await expect(dialog.locator('.page-status')).toHaveCount(0)
  expect(calls).toContain('GET /config/public')
})

test('工具审核触底保留列表，失败后原地重试，末页停止', async ({ page, calls }, info) => {
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '管理员', role: 'admin' } }),
  )
  const items = Array.from({ length: 23 }, (_, index) => ({
    ...reviewItem,
    id: String(index),
    status: 'approved',
    candidate: undefined,
    approved: { ...online, category: 'design', name: '图片压缩 ' + (index + 1) },
  }))
  let release!: () => void
  const hold = new Promise<void>((resolve) => (release = resolve))
  const requests: string[] = []
  await page.route('**/api/admin/tools*', async (r) => {
    const cursor = new URL(r.request().url()).searchParams.get('cursor') || ''
    requests.push(cursor)
    if (!cursor) return r.fulfill({ json: { items: items.slice(0, 20), nextCursor: 'second' } })
    if (requests.length === 2) {
      await hold
      return r.fulfill({ status: 503, json: { message: '服务暂时不可用' } })
    }
    return r.fulfill({ json: { items: items.slice(19) } })
  })
  await page.goto('/admin/review')
  const tail = page.locator('.page-status .page-tail')
  const rows = page.locator('.review-entry')
  await expect(rows).toHaveCount(20)
  await expect(tail.locator('button')).toHaveCount(0)
  expect(requests).toEqual([''])
  try {
    await tail.scrollIntoViewIfNeeded()
    await expect(tail.locator('.brand-loading')).toBeInViewport()
    await expect(rows).toHaveCount(20)
    await page.screenshot({ path: info.outputPath('loading.png'), animations: 'disabled' })
  } finally {
    release()
  }
  await expect(tail).toContainText('服务暂时不可用')
  await expect(rows).toHaveCount(20)
  const retry = tail.getByRole('button', { name: '重试' })
  await expect(retry).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const button = (await retry.boundingBox())!
  const hint = (await tail.getByRole('alert').boundingBox())!
  expect(button.height).toBeGreaterThanOrEqual(page.viewportSize()!.width <= 720 ? 44 : 36)
  expect(Math.abs(button.y + button.height / 2 - hint.y - hint.height / 2)).toBeLessThan(1)
  await page.screenshot({ path: info.outputPath('retry.png'), animations: 'disabled' })
  await retry.click()
  await expect(rows).toHaveCount(23)
  await tail.scrollIntoViewIfNeeded()
  await expect(tail).toHaveText('没有更多了')
  await expect(tail.locator('.page-trigger, button')).toHaveCount(0)
  expect(requests).toEqual(['', 'second', 'second'])
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.screenshot({ path: info.outputPath('end-dark.png'), animations: 'disabled' })
  expect(calls).toContain('GET /config/public')
})

test('改动记录弹窗和消息面板各自滚动续页，页面位置保持不变', async ({ page, calls }) => {
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '管理员', role: 'admin' } }),
  )
  await page.route('**/api/admin/tools', (r) => r.fulfill({ json: { items: [] } }))
  const items = Array.from({ length: 21 }, (_, i) => ({
    id: String(i),
    title: '公告 ' + i,
    body: '内容',
    read: true,
    key: 'site_config',
    action: 'saveConfig',
    createdAt: reviewItem.createdAt,
  }))
  const reads: string[] = []
  await page.route(
    (url) => ['/api/admin/audit', '/api/messages'].includes(url.pathname),
    (r) => {
      const url = new URL(r.request().url())
      reads.push(url.pathname + ':' + (url.searchParams.get('cursor') || ''))
      return r.fulfill({
        json: url.searchParams.has('cursor')
          ? { items: items.slice(20) }
          : { items: items.slice(0, 20), nextCursor: 'more' },
      })
    },
  )
  await page.goto('/admin/review')
  for (const [label, selector] of [
    ['改动记录', '.audit-dialog'],
    ['消息', '.message-panel'],
  ]) {
    await page.getByRole('button', { name: label, exact: true }).click()
    const panel = page.locator(selector)
    await expect(panel.locator('details')).toHaveCount(20)
    const top = await page.evaluate(() => scrollY)
    await panel.evaluate((el) => (el.scrollTop = el.scrollHeight))
    await expect(panel.locator('details')).toHaveCount(21)
    await expect(panel.locator('.page-tail')).toHaveText('没有更多了')
    expect(await page.evaluate(() => scrollY)).toBe(top)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
  }
  expect(reads).toEqual([
    '/api/admin/audit:',
    '/api/admin/audit:more',
    '/api/messages:',
    '/api/messages:more',
  ])
  expect(calls).toContain('GET /config/public')
})

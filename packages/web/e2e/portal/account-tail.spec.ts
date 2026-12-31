import { test, expect } from '../fixtures/portal'

test('已解锁只在滚动续页后于列表内提示结束，筛选回单页时不留页尾', async ({ page, calls }, info) => {
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 'test-reader', nickname: '读者', role: 'user' } }),
  )
  const items = Array.from({ length: 22 }, (_, i) => ({
    id: String(i),
    title: ['星空摄影指南', '儿童摄影教程'][i] ?? '旅行笔记 ' + i,
    source: '公开样本',
    type: 'drive',
    available: true,
    unlockedAt: '2026-12-30T00:00:00Z',
  }))
  await page.route('**/api/resources/unlocked*', (route) => {
    const params = new URL(route.request().url()).searchParams
    if (params.get('keyword') === '摄影') return route.fulfill({ json: { items: items.slice(0, 2) } })
    if (params.get('cursor') === 'more') return route.fulfill({ json: { items: items.slice(20) } })
    return route.fulfill({ json: { items: items.slice(0, 20), nextCursor: 'more' } })
  })
  await page.goto('/account?tab=unlocked')
  const list = page.locator('.record-list.unlocked')
  await expect(list.locator('.unlocked-row')).toHaveCount(20)
  await list.locator('.page-trigger').scrollIntoViewIfNeeded()
  const end = list.locator('.page-finished')
  await expect(end).toHaveText('没有更多了')
  await expect(list.locator('.unlocked-row')).toHaveCount(22)
  await end.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await page.screenshot({ path: info.outputPath('paged.png'), animations: 'disabled' })
  await page.getByLabel('搜索已解锁资源').fill('摄影')
  await expect(list.locator('.unlocked-row')).toHaveCount(2)
  const search = (await list.locator('.unlocked-search').boundingBox())!
  const first = (await list.locator('.unlocked-row').first().boundingBox())!
  expect(first.y).toBeGreaterThanOrEqual(search.y + search.height)
  await expect(page.locator('.account-content .record-footer')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('short.png'), animations: 'disabled' })
  expect(calls).toContain('GET /config/public')
})

import { test, expect } from '../fixtures/portal'

test('部分来源超时不误报无结果，键盘重试后保留筛选', async ({ page, calls }) => {
  const requests: string[] = []
  await page.route('**/api/search?*', (route) => {
    requests.push(route.request().url())
    return route.fulfill({ json: { items: [], partial: requests.length === 1 } })
  })
  await page.goto('/search?keyword=stars&range=week')
  const retry = page.getByRole('button', { name: '重新搜索' })
  await expect(retry).toBeVisible()
  expect(calls).toContain('GET /config/public')
  await expect(page.locator('.end')).toBeEmpty()
  await retry.press('Enter')
  await expect(page.locator('.end')).toContainText('没有找到相关资料')
  await expect(page.getByRole('button', { name: '清空筛选' })).toBeVisible()
  await expect(retry).toHaveCount(0)
  expect(requests).toHaveLength(2)
  expect(requests[1]).toBe(requests[0])
})

test('组合筛选，吸顶和第 25 条详情返回，刷新后分批重查到原位置', async ({ page, calls }) => {
  const searches: URLSearchParams[] = []
  await page.route('**/api/search?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    searches.push(params)
    const start = Number(params.get('cursor') || 0)
    const items = Array.from({ length: Math.min(20, 41 - start) }, (_, index) => {
      const n = start + index + 1
      return {
        id: n === 25 ? 'alpha' : String(n),
        title: '样本 ' + n,
        type: 'drive',
        source: '公开样本',
        isUnlocked: false,
      }
    })
    return route.fulfill({ json: { items, nextCursor: start < 40 ? String(start + 20) : undefined } })
  })
  await page.goto('/search?keyword=stars')
  await page.locator('#diskBtn').click()
  await page.getByText('测试网盘', { exact: true }).and(page.locator('.disk-chip')).click()
  await page.getByText('云盘乙', { exact: true }).click()
  await page.locator('#diskMenu .primary').click()
  await page.getByLabel('时间范围').selectOption('week')
  await page.getByLabel('排序').selectOption('relevance')
  const rows = page.locator('.result')
  await expect(rows).toHaveCount(20)
  await page.locator('.end').scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(40)
  const target = rows.nth(24).locator('.detail')
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await expect.poll(() => page.locator('.find').evaluate((el) => el.getBoundingClientRect().top)).toBe(0)
  const top = await page.evaluate(() => scrollY)
  const count = searches.length
  for (const reload of [false, true]) {
    await target.click()
    await expect(page.locator('.resource-heading')).toBeVisible()
    if (reload) await page.reload()
    await page.locator('.return').click()
    await expect(target).toBeFocused()
    await expect(rows).toHaveCount(40)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(top, 0)
    expect(searches).toHaveLength(count + (reload ? 2 : 0))
  }
  await page.locator('.end').scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(41)
  await expect(page.locator('.end')).toHaveText('没有更多了')
  expect(searches.slice(-3).map((p) => p.get('cursor'))).toEqual([null, '20', '40'])
  for (const p of searches.slice(-3)) {
    expect(p.getAll('type')).toEqual(['drive', 'cloud'])
    expect(p.get('range')).toBe('week')
    expect(p.get('sort')).toBe('relevance')
  }
  expect(calls.some((v) => v.endsWith('/unlock'))).toBe(false)
})

test('快速换词取消旧查询，首屏失败后保留关键词重试', async ({ page, calls }) => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  let retries = 0
  await page.route('**/api/search?*', async (route) => {
    if (new URL(route.request().url()).searchParams.get('keyword') === 'old') {
      await pending
      return route.fulfill({ json: { items: [] } })
    }
    if (!retries++) return route.fulfill({ status: 503, json: { message: '来源超时', code: 'BUSY' } })
    return route.fulfill({
      json: { items: [{ id: 'alpha', title: '新词结果', type: 'drive', source: '样本' }] },
    })
  })
  await page.goto('/search?keyword=old')
  await expect(page.locator('.skeleton')).toHaveCount(3)
  const box = page.getByRole('combobox', { name: '搜索资料' })
  await box.fill('new')
  await box.press('Enter')
  await expect(page.locator('.end')).toContainText('来源超时')
  await page.locator('.end button').click()
  await expect(page.locator('.result')).toContainText('新词结果')
  release()
  await expect(box).toHaveValue('new')
  await expect(page.locator('.result')).toHaveCount(1)
  expect(calls).not.toContain('POST /auth/qrcode')
})

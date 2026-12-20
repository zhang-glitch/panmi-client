import { choose } from '../fixtures/fields'
import { test, expect } from '../fixtures/portal'

test('重新搜索和切换排序后，输入框显示本次查询词，筛选沿用输入框中的新词', async ({ page, calls }) => {
  const keywords: string[] = []
  await page.route('**/api/search?*', (route) => {
    const word = new URL(route.request().url()).searchParams.get('keyword')!
    keywords.push(word)
    return route.fulfill({
      json: { items: [{ id: 'alpha', title: word, type: 'drive', source: '样本' }] },
    })
  })
  await page.goto('/')
  const box = page.getByRole('combobox', { name: '搜索资料' })
  const word = '星空摄影指南'
  await box.fill(word)
  await box.press('Enter')
  await expect(page.locator('.result h3')).toHaveText(word)
  await box.fill('未提交的草稿')
  await page.getByRole('button', { name: '返回首页' }).click()
  await expect(page.locator('.space')).toBeVisible()
  await box.fill(word)
  await page.locator('.go').click()
  await expect(page.locator('.result h3')).toHaveText(word)
  await expect(box).toHaveValue(word)
  await page.getByRole('button', { name: '清空关键词' }).click()
  await expect(box).toHaveValue('')
  await choose(page, '排序', 'relevance')
  await expect(box).toHaveValue('')
  await expect(page.locator('.pending-filters')).toBeVisible()
  await box.fill('另一个词')
  await box.press('Enter')
  await expect(page).toHaveURL(/sort=relevance/)
  await expect(box).toHaveValue('另一个词')
  await expect(page.locator('.result h3')).toHaveText('另一个词')
  await box.fill('星空')
  await page.getByRole('option', { name: word }).click()
  await expect(box).toHaveValue(word)
  await expect.poll(() => keywords).toEqual([word, word, '另一个词', word])
  expect(calls).toContain('GET /search/suggest')
})

test('部分来源超时不提示重搜，主动提交相同关键词仍保留筛选', async ({ page, calls }) => {
  const requests: string[] = []
  await page.route('**/api/search?*', (route) => {
    requests.push(route.request().url())
    return route.fulfill({ json: { items: [], partial: requests.length === 1 } })
  })
  await page.goto('/search?keyword=stars&range=week')
  const retry = page.getByRole('button', { name: '重新搜索' })
  await expect(page.locator('.end')).toContainText('暂未找到相关资料')
  await expect(retry).toHaveCount(0)
  await expect(page.locator('.search-update')).toHaveCount(0)
  expect(calls).toContain('GET /config/public')
  expect(requests).toHaveLength(1)
  await page.getByRole('combobox', { name: '搜索资料' }).press('Enter')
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
  await choose(page, '时间范围', 'week')
  await choose(page, '排序', 'relevance')
  const rows = page.locator('.result')
  await expect(rows).toHaveCount(20)
  await page.locator('.end').scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(40)
  const target = rows.nth(24).locator('.detail')
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await expect
    .poll(() => page.locator('.search-toolbar').evaluate((el) => el.getBoundingClientRect().top))
    .toBe(0)
  const top = await page.evaluate(() => scrollY)
  const count = searches.length
  for (const reload of [false, true]) {
    const entry = reload ? target : rows.nth(24).locator('.result-title')
    await entry.focus()
    await entry.press('Enter')
    await expect(page.locator('.resource-heading')).toBeVisible()
    if (reload) await page.reload()
    await page.locator('.return').click()
    await expect(entry).toBeFocused()
    await expect(rows).toHaveCount(40)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(top, 0)
    expect(searches).toHaveLength(count + (reload ? 2 : 0))
  }
  await page.locator('.end').scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(41)
  await expect(page.locator('.end')).toHaveText('没有更多了')
  const up = page.getByRole('button', { name: '回到顶部' })
  await up.click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(up).toBeHidden()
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
  await expect(page.locator('.results .brand-loading')).toHaveCount(1)
  await expect(page.locator('.skeleton')).toHaveCount(0)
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

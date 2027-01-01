import { choose } from '../fixtures/fields'
import { test, expect, config } from '../fixtures/portal'

test('空续页等待期间开始输入，补齐只更新数量，不再还焦或补读历史位置', async ({ page, calls }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'EventSource', { value: undefined })
  })
  await page.goto('/')
  await page.evaluate(() => {
    history.replaceState(
      { ...history.state, searchAnchor: { id: 'item21', count: 40, top: 1800, y: 180 } },
      '',
      '/search?keyword=live&type=drive',
    )
  })
  let finish!: () => void
  const ready = new Promise<void>((resolve) => {
    finish = resolve
  })
  const cursors: string[] = []
  const items = Array.from({ length: 20 }, (_, i) => ({
    id: 'item' + i,
    title: '资料 ' + i,
    type: 'drive',
    source: '样本',
  }))
  const live = { running: true, total: 20, typeCounts: { drive: 20 }, snapshot: 'live' }
  await page.route('**/api/search?*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    if (params.has('poll')) {
      await ready
      return route.fulfill({
        json: { ...live, running: false, items, total: 21, typeCounts: { drive: 21 } },
      })
    }
    const cursor = params.get('cursor')
    if (!cursor) return route.fulfill({ json: { ...live, items, nextCursor: 'first' } })
    cursors.push(cursor)
    return route.fulfill({
      json:
        cursor === 'first'
          ? { ...live, items: [], nextCursor: 'waiting' }
          : { items: [{ ...items[0], id: 'item21' }], total: 21, running: false },
    })
  })
  await page.reload()
  await expect.poll(() => cursors).toEqual(['first'])
  await expect(page.locator('.end .brand-loading')).toBeVisible()
  await expect(page.locator('.end button')).toHaveCount(0)
  const input = page.getByRole('combobox', { name: '搜索资料' })
  await input.fill('新的搜索词')
  expect(await page.evaluate(() => history.state.searchAnchor)).toBeNull()
  finish()
  await expect(page.locator('.drive-shortcuts small').first()).toHaveText('21', { timeout: 10000 })
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('新的搜索词')
  expect(cursors).toEqual(['first'])
  expect(calls).toContain('GET /config/public')
})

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
  await expect(box).not.toBeFocused()
  await expect(box).toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)')
  await box.click()
  await expect(box).toBeFocused()
  await expect(box).not.toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)')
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
  // 返回首页再提交同一关键词时复用本页缓存，不重复请求同一组筛选。
  await expect.poll(() => keywords).toEqual([word, '另一个词', word])
  await page.getByRole('button', { name: '返回首页' }).click()
  await expect(page).toHaveURL('/')
  expect(calls).toContain('GET /search/suggest')
})

test('桌面网盘快捷单选与面板切换同步', async ({ page, calls }) => {
  test.skip(page.viewportSize()!.width <= 720)
  await page.goto('/search?keyword=合集')
  const shortcuts = page.getByRole('group', { name: '网盘快捷筛选' })
  const first = shortcuts.getByRole('button', { name: '测试网盘' })
  const second = shortcuts.getByRole('button', { name: '云盘乙' })
  await first.click()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await second.click()
  await expect.poll(() => new URL(page.url()).searchParams.getAll('type')).toEqual(['cloud'])
  await page.locator('#diskBtn').click()
  await expect(page.locator('.disk-chip.active')).toHaveText('云盘乙')
  await page.locator('#diskMenu').getByText('测试网盘').click()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await expect(second).toHaveAttribute('aria-pressed', 'false')
  await shortcuts.getByRole('button', { name: '全部' }).click()
  await expect.poll(() => new URL(page.url()).searchParams.has('type')).toBe(false)
})

test('长标题按已提交的关键词高亮，输入草稿不改变当前结果', async ({ page, calls }) => {
  const title = '摄影教程合集 · ' + '超长标题'.repeat(12) + '（含素材合集）'
  await page.route('**/api/search?*', (route) =>
    route.fulfill({ json: { items: [{ id: 'alpha', title, type: 'drive', source: '样本' }] } }),
  )
  await page.goto('/search?keyword=合集')
  const button = page.getByRole('link', { name: '查看详情 · ' + title })
  await expect(button).toHaveText(title)
  await page.getByRole('combobox', { name: '搜索资料' }).fill('摄影')
  await expect(button.locator('mark')).toHaveText(['合集', '合集'])
  expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('相同标题逐条展示，直接打开对应详情并返回原位置', async ({ page, calls }) => {
  const item = {
    title: '资料合集',
    type: 'drive',
    source: '公开样本',
    publishedAt: '2026-05-01T00:00:00Z',
  }
  await page.route('**/api/search?*', (route) =>
    route.fulfill({
      json: {
        items: ['one', 'alpha', 'three'].map((id) => ({ ...item, id, isUnlocked: id === 'one' })),
      },
    }),
  )
  await page.goto('/search?keyword=合集')
  const rows = page.locator('.result')
  await expect(rows).toHaveCount(3)
  await expect(rows.locator('svg.entry-arrow')).toHaveCount(3)
  await expect(rows.first().locator('.entry-arrow')).toHaveCSS('border-radius', '50%')
  const offsets = await rows.locator('.entry-arrow').evaluateAll((arrows) =>
    arrows.map((arrow) => {
      const icon = arrow.getBoundingClientRect()
      const row = arrow.closest('.result')!.getBoundingClientRect()
      return Math.abs(icon.y + icon.height / 2 - (row.y + row.height / 2))
    }),
  )
  expect(Math.max(...offsets)).toBeLessThanOrEqual(1)
  await expect(rows.first().locator('.origin')).toHaveText(item.source)
  await expect(page.locator('#resultArea')).not.toContainText('已解锁')
  const rightEdges = await rows
    .locator('time')
    .evaluateAll((dates) => dates.map((el) => el.getBoundingClientRect().right))
  expect(new Set(rightEdges).size).toBe(1)
  await expect(page.locator('#resultArea .result .result-title')).toHaveCount(3)
  await expect(page.locator('#resultArea .result .result-hit')).toHaveCount(3)
  await expect(page.locator('#resultArea')).not.toContainText('同名')
  const entry = rows.nth(1).getByRole('link', { name: '查看详情 · 资料合集', exact: true })
  if (test.info().project.use.hasTouch) {
    await entry.tap()
  } else {
    await entry.hover()
    await expect(rows.nth(1)).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)', { pseudo: 'before' })
    await entry.click()
  }
  await expect(page).toHaveURL(/resource\/alpha$/)
  await page.locator('.return').click()
  await expect(entry).toBeFocused()
  await expect(rows.nth(1)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)', { pseudo: 'before' })
  await expect(rows.nth(1)).toHaveClass(/\bviewed\b/)
  await expect(rows.locator('svg.entry-arrow')).toHaveCount(3)
})

test('桌面组合筛选可一次重置，重复点击当前网盘不重复搜索', async ({ page, calls }) => {
  test.skip(page.viewportSize()!.width <= 720)
  const queries: URLSearchParams[] = []
  await page.route('**/api/search?*', (route) => {
    queries.push(new URL(route.request().url()).searchParams)
    return route.fulfill({ json: { items: [] } })
  })
  await page.goto('/search?keyword=合集&type=drive&range=week&sort=relevance')
  await expect.poll(() => queries.length).toBe(1)
  await page.locator('#diskBtn').click()
  await page.locator('#diskMenu .active').click()
  await expect(page.locator('#diskMenu')).toHaveCount(0)
  await page.getByRole('button', { name: '重置网盘、时间和排序' }).click()
  await expect.poll(() => queries.length).toBe(2)
  expect(queries[1].has('type')).toBe(false)
  expect(queries[1].get('range') ?? 'all').toBe('all')
  expect(queries[1].get('sort') ?? 'latest').toBe('latest')
  expect(queries[1].get('keyword')).toBe('合集')
})

test('部分来源超时与无匹配分别提示，主动提交相同关键词仍保留筛选', async ({ page, calls }) => {
  const requests: string[] = []
  await page.route('**/api/search?*', (route) => {
    requests.push(route.request().url())
    return route.fulfill({ json: { items: [], partial: requests.length === 1 } })
  })
  await page.goto('/search?keyword=stars&range=week')
  const retry = page.getByRole('button', { name: '重新搜索' })
  await expect(page.locator('.end')).toContainText('暂未找到相关资料')
  await expect(page.locator('.end')).toContainText('部分来源暂未返回')
  await expect(retry).toHaveCount(0)
  await expect(page.locator('.search-update')).toHaveCount(0)
  expect(calls).toContain('GET /config/public')
  expect(requests).toHaveLength(1)
  await page.getByRole('combobox', { name: '搜索资料' }).press('Enter')
  await expect(page.locator('.end')).toContainText('没有找到相关资料')
  await expect(page.locator('.end .empty-state p')).toHaveCount(0)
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
  await page.locator('#diskMenu').getByText('测试网盘', { exact: true }).click()
  await choose(page, '时间范围', 'week')
  await expect(page).toHaveURL(/range=week/)
  await choose(page, '排序', 'relevance')
  await expect(page).toHaveURL(/sort=relevance/)
  const rows = page.locator('.result')
  await expect(rows).toHaveCount(20)
  await page.locator('.end').scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(40)
  const target = rows.nth(24).locator('.detail')
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await expect
    .poll(() => page.locator('.search-toolbar').evaluate((el) => el.getBoundingClientRect().top))
    .toBe(0)
  const initialY = await target.evaluate((el) => el.getBoundingClientRect().top)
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
    if (!reload) await expect(rows.nth(24)).toHaveClass(/\bviewed\b/)
    await expect(rows).toHaveCount(40)
    await expect
      .poll(() => target.evaluate((el) => el.getBoundingClientRect().top))
      .toBeCloseTo(initialY, 0)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(top, 0)
    expect(searches).toHaveLength(count + (reload ? 2 : 0))
  }
  await page.locator('.end').scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(41)
  await expect(page.locator('.end')).toHaveText('没有更多了')
  const up = page.getByRole('button', { name: '回到顶部' })
  await expect(page.locator('.search-toolbar .back-top')).toHaveCount(0)
  await expect(up).toHaveCSS('position', 'fixed')
  await expect(up).toBeInViewport()
  await up.click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(up).toBeHidden()
  expect(searches.slice(-3).map((p) => p.get('cursor'))).toEqual([null, '20', '40'])
  for (const p of searches.slice(-3)) {
    expect(p.getAll('type')).toEqual(['drive'])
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

test('手机单选网盘单行横滑，面板入口固定，打开排序不聚焦输入框', async ({ page, calls }) => {
  test.skip(page.viewportSize()!.width > 720)
  const panTypes = Array.from({ length: 10 }, (_, i) => ({
    code: 'drive' + i,
    label: '网盘' + i,
    enabled: true,
  }))
  await page.route('**/api/config/public', (r) => r.fulfill({ json: { ...config, panTypes } }))
  await page.goto('/search?keyword=合集&type=drive0')
  const rail = page.locator('.drive-shortcuts')
  await expect(rail.locator('button')).toHaveCount(11)
  const clear = page.locator('#diskBtn')
  const before = await clear.boundingBox()
  expect(
    await rail.evaluate((el) => {
      el.scrollLeft = el.scrollWidth
      return el.scrollLeft > 0 && el.scrollHeight === el.clientHeight
    }),
  ).toBe(true)
  expect(await clear.boundingBox()).toEqual(before)
  await page.getByRole('button', { name: /^排序，/ }).click()
  const picker = page.getByRole('dialog', { name: '排序' })
  await expect(picker).toBeVisible()
  await expect(picker.locator('[aria-pressed] svg')).toHaveCount(1)
  await expect(picker.locator('[aria-pressed="true"]')).toHaveCSS('font-weight', '600')
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BUTTON')
  await page.keyboard.press('Escape')
  await expect(rail.locator('button')).toHaveCount(11)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true)
  expect(calls).toContain('GET /search')
})

test('单选网盘，清空网盘保留时间、排序和关键词', async ({ page, calls }) => {
  test.skip(page.viewportSize()!.width > 720)
  await page.goto('/search?keyword=合集&type=drive&range=day&sort=relevance')
  const bar = page.locator('.search-toolbar')
  await expect(bar.locator('[data-drive=drive]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.result-options .mobile-picker').first()).toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  )
  await bar.getByRole('button', { name: '云盘乙' }).click()
  await expect(bar.locator('[data-drive=cloud]')).toHaveAttribute('aria-pressed', 'true')
  await bar.getByRole('button', { name: '全部', exact: true }).click()
  await expect(bar.locator('[aria-pressed=true]')).toHaveText('全部')
  const values = new URL(page.url()).searchParams
  expect(values.has('type')).toBe(false)
  expect(values.get('keyword')).toBe('合集')
  expect(values.get('range')).toBe('day')
  expect(values.get('sort')).toBe('relevance')
  expect(calls).toContain('GET /search')
})

test('桌面时间和排序箭头紧跟不同长度的选项，点击范围保持稳定', async ({ page, calls }) => {
  test.skip(page.viewportSize()!.width <= 720)
  await page.goto('/search?keyword=大学生')
  const controls = page.locator('.filters .el-select')
  await expect(controls).toHaveCount(2)
  const measure = () =>
    controls.evaluateAll((items) =>
      items.map((item) => {
        const range = document.createRange()
        range.selectNodeContents(item.querySelector('.el-select__placeholder')!)
        const gap =
          item.querySelector('.el-select__suffix')!.getBoundingClientRect().left -
          range.getBoundingClientRect().right
        return { gap, width: item.getBoundingClientRect().width }
      }),
    )
  const initial = await measure()
  await choose(page, '时间范围', 'day')
  await choose(page, '排序', 'relevance')
  await expect(controls.last()).toContainText('相关度')
  const after = await measure()
  for (const { gap } of [...initial, ...after]) {
    expect(gap).toBeGreaterThanOrEqual(2)
    expect(gap).toBeLessThanOrEqual(6)
  }
  expect(after.map((c) => c.width)).toEqual(initial.map((c) => c.width))
  expect(calls).toContain('GET /search')
})

test('单页搜索结果在列表内自然结束，不占用页尾高度', async ({ page, calls }) => {
  await page.route('**/api/search?*', (route) =>
    route.fulfill({ json: { items: [{ id: '1', title: '旅行指南', type: 'drive', source: '样本' }] } }),
  )
  await page.goto('/search?keyword=旅行')
  await expect(page.locator('.result')).toHaveCount(1)
  await expect(page.locator('.end')).toBeHidden()
  await expect(page.locator('.page-finished')).toHaveCount(0)
  expect(calls).toContain('GET /config/public')
})

test('设备时间快五分钟，触底只加载第二页', async ({ page, calls }) => {
  const requests: (string | null)[] = []
  await page.clock.setFixedTime(new Date(Date.now() + 301000))
  await page.route('**/api/search?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    const cursor = params.get('cursor')
    requests.push(cursor)
    if (requests.length > 2) return route.fulfill({ status: 429, json: { message: '重复请求' } })
    const items = Array.from({ length: cursor ? 1 : 20 }, (_, i) => ({
      id: 'course' + (cursor ? 20 : i),
      type: 'drive',
      source: '课程',
      title: '摄影课程 ' + (cursor ? 20 : i),
    }))
    return route.fulfill({
      json: {
        items,
        snapshot: 'abc',
        remainingMs: 280000,
        partial: false,
        running: false,
        total: 21,
        typeCounts: { drive: 21 },
        nextCursor: cursor ? undefined : 'second',
      },
    })
  })
  await page.goto('/search?keyword=course')
  await expect(page.locator('.result')).toHaveCount(20)
  await page.locator('.end').scrollIntoViewIfNeeded()
  await expect(page.locator('.result')).toHaveCount(21)
  await expect(page.locator('.result-list .page-finished')).toBeVisible()
  await expect(page.locator('.end')).toHaveText('没有更多了')
  expect(requests).toEqual([null, 'second'])
  expect(calls).toContain('GET /config/public')
})

test('跨五分钟返回长列表只预取首页，失败不丢位置，点击更新才切换', async ({ page, calls }) => {
  const cursors: (string | null)[] = []
  await page.route('**/api/search?*', (route) => {
    const cursor = new URL(route.request().url()).searchParams.get('cursor')
    cursors.push(cursor)
    if (cursors.length === 7) return route.fulfill({ status: 503, json: { message: '请稍后重试' } })
    if (cursors.length > 7)
      return route.fulfill({
        json: {
          remainingMs: 300000,
          items: [{ id: 'new', title: 'Python 新版教程', source: '课程', type: 'drive' }],
        },
      })
    const start = Number(cursor)
    const items = Array.from({ length: 20 }, (_, i) => ({
      id: start + i === 90 ? 'alpha' : 'item' + (start + i),
      title: 'Python 编程 ' + (start + i) + (i % 2 ? '' : ' 基础教程及课后习题'.repeat(8)),
      type: 'drive',
      source: '课程',
      publishedAt: '2026-12-11T00:00:00Z',
    }))
    return route.fulfill({ json: { items, remainingMs: 300000, nextCursor: String(start + 20) } })
  })
  await page.goto('/search?keyword=python')
  const rows = page.locator('.result')
  for (let count = 20; count <= 120; count += 20) {
    await expect(rows).toHaveCount(count)
    if (count < 120) await page.locator('.end').scrollIntoViewIfNeeded()
  }
  const entry = page.locator('.detail[data-resource="alpha"]')
  await entry.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await expect(entry.locator('mark')).toHaveText('Python')
  await expect(page.locator('.result-page').first()).toHaveClass(/compact/)
  expect(await page.locator('.result .meta').count()).toBeLessThan(120)
  const y = () => entry.evaluate((el) => el.getBoundingClientRect().top)
  await entry.focus()
  const initial = await y()
  await entry.press('Enter')
  await expect(page.locator('.resource-heading')).toBeVisible()
  await page.goBack()
  await expect(entry).toBeFocused()
  await expect.poll(async () => Math.abs((await y()) - initial)).toBeLessThan(2)
  await page.goForward()
  await expect(page.locator('.resource-heading')).toBeVisible()
  await page.goBack()
  await expect(entry).toBeFocused()
  await expect.poll(async () => Math.abs((await y()) - initial)).toBeLessThan(2)
  expect(cursors).toHaveLength(6)
  await entry.press('Enter')
  await expect(page.locator('.resource-heading')).toBeVisible()
  await page.clock.setFixedTime(new Date(Date.now() + 310000))
  await page.locator('.return').click()
  const bar = page.locator('.search-renew')
  await expect(bar).toContainText('已保留原结果')
  await expect(entry).toBeFocused()
  await expect.poll(async () => Math.abs((await y()) - initial)).toBeLessThan(2)
  await expect(rows).toHaveCount(120)
  await expect(page.locator('#resultArea')).not.toHaveAttribute('inert')
  expect(cursors).toEqual([null, '20', '40', '60', '80', '100', null])
  await bar.getByText('重试').click()
  await expect(bar).toContainText('查看最新')
  await expect(page.locator('.end button')).toHaveCount(0)
  await expect(rows).toHaveCount(120)
  await expect.poll(async () => Math.abs((await y()) - initial)).toBeLessThan(2)
  await bar.getByText('查看最新').click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('新版教程')
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  expect(cursors.slice(7)).toEqual([null])
  expect(calls).not.toContain('POST /resource/alpha/unlock')
})

test('长标题跨屏还焦，过期返回首页相同全程静默且保留已加载批次', async ({ page, calls }) => {
  let requests = 0
  await page.route('**/api/search?*', (route) => {
    const offset = Number(new URL(route.request().url()).searchParams.get('cursor'))
    requests++
    const items = Array.from({ length: 20 }, (_, i) => ({
      id: offset + i === 90 ? 'alpha' : 'item' + (offset + i),
      title: 'Python 编程 ' + (offset + i) + ' 零基础进阶实战含真题练习资料电子书',
      source: '课程',
      type: 'drive',
    }))
    return route.fulfill({
      json: { items, remainingMs: 300000, nextCursor: offset < 100 ? String(offset + 20) : undefined },
    })
  })
  await page.goto('/search?keyword=python')
  const rows = page.locator('.result')
  for (let count = 20; count <= 120; count += 20) {
    await expect(rows).toHaveCount(count)
    if (count < 120) await page.locator('.end').scrollIntoViewIfNeeded()
  }
  const entry = page.locator('.detail[data-resource="alpha"]')
  await entry.click()
  await expect(page.locator('.resource-heading')).toBeVisible()
  await page.clock.setFixedTime(new Date(Date.now() + 310000))
  const checked = page.waitForResponse('**/api/search?*')
  await page.goBack()
  await checked
  await expect(entry).toBeFocused()
  await expect(rows).toHaveCount(120)
  await expect(page.locator('.end')).toHaveText('没有更多了')
  await expect(page.locator('.search-renew')).toHaveCount(0)
  await expect(page.locator('.result-page').first()).toHaveClass(/compact/)
  await page.setViewportSize({ width: page.viewportSize()!.width > 720 ? 320 : 1440, height: 750 })
  const target = page.locator('#search-result-item19')
  await target.focus()
  await expect(page.locator('article #search-result-item19')).toBeFocused()
  await expect
    .poll(() =>
      target.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        return (
          rect.top >= document.querySelector('.search-toolbar')!.getBoundingClientRect().bottom &&
          rect.bottom <= innerHeight - 80
        )
      }),
    )
    .toBe(true)
  await page.setViewportSize({ width: page.viewportSize()!.width === 320 ? 1440 : 320, height: 750 })
  await expect
    .poll(() =>
      target.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        return (
          el === document.activeElement &&
          rect.top >= document.querySelector('.search-toolbar')!.getBoundingClientRect().bottom &&
          rect.bottom <= innerHeight - 80
        )
      }),
    )
    .toBe(true)
  expect(requests).toBe(7)
  expect(calls).toContain('GET /resource/alpha')
})

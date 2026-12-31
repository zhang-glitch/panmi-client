import { test, expect } from '../fixtures/portal'

test('补齐静默更新分类数量，查看全部可读取最新结果', async ({ page, calls }) => {
  const requests: string[] = []
  let finish!: () => void
  const release = new Promise<void>((resolve) => {
    finish = resolve
  })
  const row = (n: number) => ({
    id: String(n),
    title: '星空摄影 ' + n,
    type: 'drive',
    source: '示例来源',
    isUnlocked: false,
  })
  await page.route('**/api/search?*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    const done = params.has('poll')
    const filtered = params.has('type')
    requests.push(params.toString())
    if (done) {
      expect(route.request().headers().accept).toContain('text/event-stream')
      await release
      const frame = {
        snapshot: 'same',
        grouped: true,
        running: false,
        items: [row(21), row(20)],
        typeCounts: { drive: 21 },
        total: 21,
      }
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: ' + JSON.stringify(frame) + '\n\n',
      })
    }
    return route.fulfill({
      json: {
        snapshot: 'same',
        grouped: !filtered,
        running: !done && !filtered,
        items: filtered ? [row(21), row(1)] : [row(1)],
        typeCounts: { drive: done || filtered ? 21 : 1 },
        total: done || filtered ? 21 : 1,
      },
    })
  })
  await page.goto('/search?keyword=stars')
  await expect(page.locator('.drive-heading small')).toHaveText('1')
  expect(calls).toContain('GET /config/public')
  finish()
  await expect(page.locator('.drive-heading small')).toHaveText('21')
  await expect(page.locator('.result h3').first()).toHaveText('星空摄影 1')
  await expect(page.getByText('查看更新')).toHaveCount(0)
  await page.locator('.drive-heading button').click()
  await expect(page.locator('.result h3').first()).toHaveText('星空摄影 21')
  expect(requests[2]).toContain('snapshot=same')
  expect(page.url()).not.toContain('snapshot')
})

test('后台尚未结束时点查看全部，立即展示晚到资源且不重复首搜', async ({ page, calls }) => {
  const hits: URLSearchParams[] = []
  await page.route('**/api/search?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    hits.push(params)
    if (params.has('poll'))
      return route.fulfill({ json: { items: [], running: true, partial: true, snapshot: 'ongoing' } })
    const filtered = params.has('type')
    const ids = filtered ? [5, 1, 2, 3, 4] : [1, 2, 3]
    return route.fulfill({
      json: {
        running: true,
        partial: true,
        grouped: !filtered,
        snapshot: 'ongoing',
        typeCounts: { drive: filtered ? 5 : 4 },
        total: filtered ? 5 : 4,
        items: ids.map((id) => ({
          id: String(id),
          type: 'drive',
          title: '摄影教程 ' + id,
          source: '示例来源',
          isUnlocked: false,
        })),
      },
    })
  })
  await page.goto('/search?keyword=photo')
  await expect(page.locator('.drive-heading small')).toHaveText('4')
  expect(calls).toContain('GET /config/public')
  await page.locator('.drive-heading button').click()
  await expect(page.locator('.result h3').first()).toHaveText('摄影教程 5')
  await expect(page.locator('.result h3')).toHaveCount(5)
  await expect(page.getByText('没有更多了')).toHaveCount(0)
  expect(hits.filter((q) => !q.has('snapshot'))).toHaveLength(1)
  expect(hits.find((q) => q.has('type'))?.get('snapshot')).toBe('ongoing')
})

test('SSE 中间帧刷新分类，连接中断后原任务轮询完成且不重排', async ({ page, calls }) => {
  const steps: string[] = []
  let resume!: () => void
  const release = new Promise<void>((resolve) => {
    resume = resolve
  })
  const row = (id: number) => ({
    id: String(id),
    type: 'drive',
    title: '课程 ' + id,
    source: '示例',
    isUnlocked: false,
  })
  const progress = (n: number, running = true) => ({
    items: [row(n)],
    snapshot: 'live',
    remainingMs: 280000,
    progressVersion: running ? String(n).repeat(24) : undefined,
    grouped: true,
    total: n,
    typeCounts: { drive: n },
    running,
  })
  await page.route('**/api/search?*', async (route) => {
    const req = route.request()
    const p = new URL(req.url()).searchParams
    if (!p.has('poll')) {
      steps.push('first')
      return route.fulfill({ json: progress(1) })
    }
    expect(p.get('snapshot')).toBe('live')
    if (req.headers().accept.includes('text/event-stream')) {
      expect(p.has('progressVersion')).toBe(false)
      steps.push('sse')
      return route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: ' + JSON.stringify(progress(6)) + '\n\n',
      })
    }
    expect(p.get('progressVersion')).toBe('6'.repeat(24))
    steps.push('poll')
    await release
    return route.fulfill({ json: progress(12, false) })
  })
  await page.goto('/search?keyword=live')
  await expect(page.locator('.drive-heading small')).toHaveText('6')
  expect(calls).toContain('GET /config/public')
  await expect(page.locator('.drive-heading button')).toBeVisible()
  await expect(page.locator('.result h3').first()).toHaveText('课程 1')
  resume()
  await expect(page.locator('.drive-heading small')).toHaveText('12')
  await expect(page.locator('.result h3')).toHaveCount(3)
  expect(steps).toEqual(['first', 'sse', 'poll'])
})

test('分类凭证失效后只重试一次，相同预览静默恢复 SSE', async ({ page, calls }) => {
  const steps: string[] = []
  const preview = {
    items: [{ id: '1', type: 'drive', title: '摄影课程', source: '示例', isUnlocked: false }],
    grouped: true,
    partial: true,
    running: true,
    total: 4,
    typeCounts: { drive: 4 },
    remainingMs: 300000,
  }
  await page.route('**/api/search?*', async (route) => {
    const req = route.request()
    const params = new URL(req.url()).searchParams
    const token = params.get('snapshot')
    if (!params.has('poll')) {
      expect(token).toBeNull()
      const snapshot = steps.length ? 'new' : 'old'
      steps.push(snapshot)
      return route.fulfill({ json: { ...preview, snapshot } })
    }
    const streaming = req.headers().accept.includes('text/event-stream')
    steps.push((streaming ? 'sse-' : 'poll-') + token)
    if (token === 'old')
      return route.fulfill({ status: 400, json: { code: 'CURSOR_INVALID', message: '搜索结果已过期' } })
    const final = {
      ...preview,
      snapshot: token,
      running: false,
      partial: false,
      total: 9,
      typeCounts: { drive: 9 },
    }
    return route.fulfill({
      contentType: 'text/event-stream',
      body: 'data: ' + JSON.stringify(final) + '\n\n',
    })
  })
  await page.goto('/search?keyword=photo')
  await expect(page.locator('.end .retry-note')).toContainText('搜索结果已过期')
  await expect(page.locator('.drive-heading small')).toHaveText('4')
  await page.locator('.end .retry-note button').click()
  await expect(page.locator('.drive-heading small')).toHaveText('9')
  await expect(page.locator('.search-renew, .end .retry-note')).toHaveCount(0)
  expect(steps).toEqual(['old', 'sse-old', 'poll-old', 'new', 'sse-new'])
  expect(calls).toContain('GET /config/public')
})

test('中断时最后一行已下架，仍能手动用最新游标加载晚到结果', async ({ page, calls }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'EventSource', { value: undefined }))
  const steps: string[] = []
  const item = { id: '1', type: 'drive', title: '初始资料', source: '示例', isUnlocked: false }
  const live = { partial: true, running: true, snapshot: 'task', remainingMs: 295000 }
  await page.route('**/api/search?*', async (route) => {
    const p = new URL(route.request().url()).searchParams
    const cursor = p.get('cursor')
    if (p.has('poll')) {
      steps.push('poll')
      return route.fulfill({ status: 503, body: '' })
    }
    steps.push(cursor ?? 'first')
    if (!cursor)
      return route.fulfill({
        json: { ...live, items: [item], typeCounts: { drive: 1 }, total: 1, nextCursor: 'first-page' },
      })
    if (cursor === 'first-page') {
      await page.clock.setFixedTime(new Date(Date.now() + 40000))
      return route.fulfill({
        json: {
          ...live,
          remainingMs: 255000,
          items: [],
          removed: ['1'],
          total: 0,
          typeCounts: {},
          nextCursor: 'late',
        },
      })
    }
    return route.fulfill({
      json: {
        ...live,
        remainingMs: 254000,
        running: false,
        partial: false,
        items: [{ ...item, id: '2', title: '晚到资料' }],
        total: 1,
        typeCounts: { drive: 1 },
      },
    })
  })
  await page.goto('/search?keyword=late&type=drive')
  await expect(page.locator('.end .retry-note')).toContainText('中断', { timeout: 10000 })
  await expect(page.locator('.result')).toHaveCount(0)
  expect(steps).toEqual(['first', 'first-page', 'poll'])
  await page.locator('.end .retry-note').getByRole('button', { name: '加载更多' }).click()
  await expect(page.locator('.result h3')).toHaveText('晚到资料')
  await expect(page.locator('.end .retry-note')).toHaveCount(0)
  expect(steps).toEqual(['first', 'first-page', 'poll', 'late'])
  expect(calls).toContain('GET /config/public')
})

test('断网超出更新窗口后保留卡片，重试只取原任务进度', async ({ page, calls }) => {
  const steps: string[] = []
  const preview = {
    items: [{ id: '1', type: 'drive', title: '星空摄影', source: '示例', isUnlocked: false }],
    grouped: true,
    running: true,
    partial: true,
    snapshot: 'retry',
    total: 4,
    typeCounts: { drive: 4 },
    remainingMs: 298000,
  }
  let release!: () => void
  const offline = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/search?*', async (route) => {
    const req = route.request()
    const params = new URL(req.url()).searchParams
    if (!params.has('poll')) {
      steps.push('first')
      return route.fulfill({ json: preview })
    }
    expect(params.get('snapshot')).toBe('retry')
    if (req.headers().accept.includes('text/event-stream')) {
      steps.push('sse')
      return route.fulfill({ status: 503, body: '' })
    }
    steps.push('poll')
    if (steps.length === 3) {
      await offline
      return route.fulfill({ status: 503, body: '' })
    }
    return route.fulfill({
      json: { ...preview, running: false, partial: false, total: 9, typeCounts: { drive: 9 } },
    })
  })
  await page.goto('/search?keyword=stars')
  await expect(page.locator('.drive-heading small')).toHaveText('4')
  await expect.poll(() => steps.length).toBe(3)
  await page.clock.setFixedTime(new Date(Date.now() + 40000))
  release()
  await expect(page.locator('.end .retry-note')).toContainText('中断')
  await expect(page.locator('.result h3')).toHaveText('星空摄影')
  await page.locator('.end .retry-note button').click()
  await expect(page.locator('.drive-heading small')).toHaveText('9')
  await expect(page.locator('.search-renew, .end .retry-note')).toHaveCount(0)
  expect(steps).toEqual(['first', 'sse', 'poll', 'poll'])
  expect(calls).toContain('GET /config/public')
})

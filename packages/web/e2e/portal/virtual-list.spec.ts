import type { Page } from '@playwright/test'
import { test, expect, config } from '../fixtures/portal'

const createdAt = '2026-12-27T04:00:00Z'
const tool = (i: number) => ({
  id: String(i),
  name: '画板 ' + i,
  url: 'https://example.org/' + i,
  category: 'design',
  description: i % 3 ? '多人协作' : '记录和分享想法。'.repeat(14),
  tags: ['在线', '设计'],
  isFavorite: i % 3 === 1,
})

async function setup(page: Page) {
  await page.route('**/api/messages/unread-count', (r) => r.fulfill({ json: { count: 0 } }))
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'reader', nickname: '读者', role: 'user' } }),
  )
  await page.route('**/api/config/public', (r) => r.fulfill({ json: config }))
}

// 每次滚动后只等下一帧，不能用等待最终可见的断言掩盖中间的空白帧。
async function rapidScroll(page: Page) {
  const list = page.locator('.virtual-list')
  await expect(list.locator('[data-compact]').first()).toBeAttached()
  const problems = await list.evaluate(async (el) => {
    const base = scrollY + el.getBoundingClientRect().top
    const height = el.clientHeight
    const errors: string[] = []
    const frames = [0.14, 0.3, 0.82, 0.52, 0.15, 0.72, 0.06, 0.9, 0.24, 0.46]
    for (const p of frames) {
      // 从独立任务模拟拖动滚动条，检查浏览器准备绘制时的内容。
      await new Promise((resolve) => setTimeout(resolve, 0))
      const y = Math.round(base + height * p)
      scrollTo({ top: y, behavior: 'instant' })
      await new Promise(requestAnimationFrame)
      const blocks = Array.from(el.children)
      const visible = blocks.filter((block) => {
        const r = block.getBoundingClientRect()
        return r.bottom > 0 && r.top < innerHeight
      })
      if (!visible.length || visible.some((block) => !block.querySelector('.tool-card')))
        errors.push('空白 ' + p)
      if (Math.abs(y - scrollY) > 1 || Math.abs(height - el.clientHeight) > 1) errors.push('位置 ' + p)
      for (const block of visible) {
        const index = Number(block.getAttribute('data-start'))
        block.querySelectorAll('.tool-name').forEach((title, i) => {
          const id = index + i
          if (
            title.textContent !== '画板 ' + id ||
            title.closest('a')?.href !== 'https://example.org/' + id ||
            title.closest('.tool-card')?.querySelector('.favorite')?.getAttribute('aria-pressed') !==
              String(id % 3 === 1)
          )
            errors.push('内容 ' + id)
        })
      }
    }
    return errors
  })
  expect(problems).toEqual([])
}

test.describe('手机快速滚动', () => {
  test.use({ isMobile: true, hasTouch: true })
  test('跨屏反复换向的首帧没有空白或卡片串位', async ({ page, viewport }) => {
    test.skip(viewport!.width > 720)
    await setup(page)
    await page.route('**/api/tools?*', (r) =>
      r.fulfill({ json: { items: Array.from({ length: 180 }, (_, i) => tool(i)) } }),
    )
    await page.goto('/tools')
    await rapidScroll(page)
  })

  test('触摸快速滑动并反向，延迟到达的观察通知不会卸载当前卡片', async ({ page, viewport }) => {
    test.skip(viewport!.width > 720)
    await setup(page)
    await page.addInitScript(() => {
      window.IntersectionObserver = class extends IntersectionObserver {
        constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
          super((entries, observer) => setTimeout(() => callback(entries, observer), 100), options)
        }
      }
    })
    await page.route('**/api/tools?*', (r) =>
      r.fulfill({ json: { items: Array.from({ length: 180 }, (_, i) => tool(i)) } }),
    )
    await page.goto('/tools')
    await rapidScroll(page)
    const client = await page.context().newCDPSession(page)
    const sample = await page.evaluateHandle(() => {
      const list = document.querySelector<HTMLElement>('.virtual-list')!
      const start = scrollY
      const height = list.clientHeight
      const result = { moving: 0, blank: 0, shift: 0, low: start, high: start }
      let y = start,
        frame = 0
      function check() {
        if (y !== scrollY) result.moving++
        y = scrollY
        result.low = Math.min(y, result.low)
        result.high = Math.max(y, result.high)
        if (list.clientHeight !== height) result.shift++
        const node = document.elementFromPoint(innerWidth / 2, innerHeight / 2)
        if (node?.closest('[data-compact]')) result.blank++
        frame = requestAnimationFrame(check)
      }
      check()
      return () => {
        cancelAnimationFrame(frame)
        return result
      }
    })
    for (const direction of [1, 1, -1, 1, -1, -1]) {
      const point = (fraction: number) => [
        {
          x: Math.round(viewport!.width / 2),
          y: Math.round(viewport!.height * (0.5 + direction * (0.31 - 0.62 * fraction))),
        },
      ]
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) })
      for (let i = 1; i <= 5; i++)
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(i / 5) })
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(90)
    }
    await page.waitForTimeout(180)
    const result = await sample.evaluate((stop) => stop())
    await client.detach()
    expect(result.moving).toBeGreaterThan(5)
    expect(result.high - result.low).toBeGreaterThan(700)
    expect(result.blank).toBe(0)
    expect(result.shift).toBe(0)
  })

  test('慢续页时反复触底只请求一次，重叠记录保持原顺序', async ({ page, viewport }) => {
    test.skip(viewport!.width > 720)
    await setup(page)
    let reads = 0
    let finish!: () => void
    const delay = new Promise<void>((resolve) => (finish = resolve))
    await page.route('**/api/tools?*', async (r) => {
      if (new URL(r.request().url()).searchParams.has('cursor')) {
        reads++
        await delay
        return r.fulfill({ json: { items: Array.from({ length: 21 }, (_, i) => tool(i + 59)) } })
      }
      return r.fulfill({
        json: { items: Array.from({ length: 60 }, (_, i) => tool(i)), nextCursor: 'more' },
      })
    })
    await page.goto('/tools')
    const list = page.locator('.virtual-list')
    await expect(list).toHaveAttribute('data-count', '60')
    const bottom = () =>
      page.evaluate(() => {
        scrollTo(0, document.documentElement.scrollHeight)
        return scrollY
      })
    const y = await bottom()
    await expect(page.locator('.end .brand-loading')).toBeVisible()
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(1)
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => scrollTo(0, 0))
      await expect(page.getByTitle('画板 0', { exact: true })).toBeVisible()
      await bottom()
      await expect(page.getByTitle('画板 59', { exact: true })).toBeVisible()
    }
    await page.evaluate(() => scrollTo(0, 0))
    finish()
    await expect(list).toHaveAttribute('data-count', '80')
    await rapidScroll(page)
    expect(reads).toBe(1)
  })
})

test('管理菜单在卡片回收后仍能通过键盘和点击反复打开', async ({ page }) => {
  await setup(page)
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '管理员', role: 'admin' } }),
  )
  await page.route('**/api/tools?*', (r) =>
    r.fulfill({ json: { items: Array.from({ length: 180 }, (_, i) => tool(i)) } }),
  )
  await page.goto('/tools')
  const trigger = page.getByRole('button', { name: '管理工具 画板 0', exact: true })
  await expect(trigger).toBeVisible()
  await rapidScroll(page)
  await expect(trigger).toHaveCount(0)
  await page.evaluate(() => scrollTo(0, 0))
  const edit = page.getByRole('menuitem', { name: '编辑工具' })
  await trigger.press('ArrowDown')
  await expect(edit).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(edit).toBeHidden()
  await trigger.click()
  await expect(edit).toBeVisible()
})

// 先检查首帧，再等观察器完成挂载和回收，核对实际滚动距离、文档高度与命中行。
async function checkScroll(page: Page, selector: string, root = '.virtual-list') {
  const list = page.locator(root)
  await expect(list.locator('[data-compact]').first()).toBeAttached()
  const size = await page.evaluate(() => document.documentElement.scrollHeight)
  for (const progress of [0.42, 0.87, 0.25, 0.64]) {
    const { top, blank } = await list.evaluate(async (el, p) => {
      window.scrollTo({
        top: el.getBoundingClientRect().top + scrollY + el.clientHeight * p,
        behavior: 'instant',
      })
      const top = scrollY
      await new Promise(requestAnimationFrame)
      const blank = Array.from(el.querySelectorAll('[data-compact]')).some((block) => {
        const rect = block.getBoundingClientRect()
        return rect.bottom > 0 && rect.top < innerHeight
      })
      return { top, blank }
    }, progress)
    expect(blank).toBe(false)
    await expect
      .poll(() =>
        page.locator(selector).evaluateAll((els) =>
          els.some((el) => {
            const r = el.getBoundingClientRect()
            return r.top < innerHeight * 0.7 && r.bottom > innerHeight * 0.35
          }),
        ),
      )
      .toBe(true)
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const after = await page.evaluate(() => ({
      y: scrollY,
      height: document.documentElement.scrollHeight,
      overflow: document.documentElement.scrollWidth - innerWidth,
    }))
    expect(Math.abs(after.y - top)).toBeLessThanOrEqual(1)
    expect(Math.abs(after.height - size)).toBeLessThanOrEqual(1)
    expect(after.overflow).toBeLessThanOrEqual(0)
  }
}

test('资源搜索连续跨页换向，首帧还原完整条目且长短标题不引起位移', async ({ page }) => {
  await setup(page)
  await page.route('**/api/search?*', (route) => {
    const start = Number(new URL(route.request().url()).searchParams.get('cursor'))
    const items = Array.from({ length: 20 }, (_, i) => ({
      id: 'result' + (start + i),
      title: 'Python ' + (start + i) + (i % 3 ? ' 入门' : ' 编程进阶与实战'.repeat(12)),
      source: '课程',
      type: 'drive',
    }))
    return route.fulfill({ json: { items, nextCursor: start < 100 ? String(start + 20) : undefined } })
  })
  await page.goto('/search?keyword=python')
  const results = page.locator('article.result')
  await expect(results.first()).toBeVisible()
  const [long, short] = await results.evaluateAll((els) =>
    els.slice(0, 2).map((el) => {
      const title = el.querySelector('.title-lines')!
      const rect = title.getBoundingClientRect()
      const line = parseFloat(getComputedStyle(title).lineHeight)
      return {
        lines: Math.round(rect.height / line),
        gap: el.querySelector('.meta')!.getBoundingClientRect().top - rect.bottom,
        height: el.getBoundingClientRect().height,
        line,
        fullText: title.parentElement!.title === title.textContent,
      }
    }),
  )
  expect([short.lines, long.lines]).toEqual([1, 2])
  expect(long.fullText).toBe(true)
  expect(long.height - short.height).toBeCloseTo(short.line, 0)
  expect(short.gap).toBeGreaterThan(0)
  expect(short.gap).toBeLessThanOrEqual(8)
  expect(long.gap).toBeCloseTo(short.gap, 0)
  for (let count = 20; count <= 120; count += 20) {
    await expect(page.locator('.result')).toHaveCount(count)
    if (count < 120) await page.locator('.end').scrollIntoViewIfNeeded()
  }
  await checkScroll(page, 'article.result', '#resultArea')
})

test('工具长列表双向滚动回收，续页无重复，详情和旋转后仍能操作', async ({ page }) => {
  await setup(page)
  const starts: number[] = []
  await page.route('**/api/tools?*', (r) => {
    const query = new URL(r.request().url()).searchParams
    if (query.has('preview')) return r.fulfill({ json: { items: [], groups: [] } })
    const start = Number(query.get('cursor') || 0)
    starts.push(start)
    return r.fulfill({
      json: {
        items: Array.from({ length: 20 }, (_, i) => tool(start + i)),
        nextCursor: start < 180 ? String(start + 20) : undefined,
        total: 200,
      },
    })
  })
  await page.goto('/tools')
  await page.getByLabel('搜索工具').fill('画板')
  const list = page.locator('.virtual-list')
  await expect(list).toHaveAttribute('data-count', '20')
  const [long, short] = await list.locator('.tool-card').evaluateAll((els) =>
    els.slice(0, 2).map((el) => {
      const description = el.querySelector('p')!
      const text = description.getBoundingClientRect()
      const meta = el.querySelector('.tool-meta')!.getBoundingClientRect()
      return {
        lines: Math.round(text.height / parseFloat(getComputedStyle(description).lineHeight)),
        height: el.getBoundingClientRect().height,
        gap: meta.top - text.bottom,
        actions: meta.top,
      }
    }),
  )
  if (page.viewportSize()!.width <= 720) {
    expect([long.lines, short.lines]).toEqual([2, 1])
    expect(short.height).toBeLessThan(long.height)
    expect(short.gap).toBeLessThanOrEqual(8)
  } else {
    expect(short.height).toBe(long.height)
    expect(short.actions).toBe(long.actions)
  }
  for (let pageIndex = 1; pageIndex <= 10; pageIndex++) {
    if (pageIndex > 1) await page.locator('.end .page-trigger').scrollIntoViewIfNeeded()
    await expect(list).toHaveAttribute('data-count', String(pageIndex * 20))
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(page.getByTitle('画板 199', { exact: true })).toBeVisible()
  const preview = list.locator('.tool-card > p')
  expect(
    await preview.evaluateAll((rows) => rows.every((el) => el.getAttribute('title') === el.textContent)),
  ).toBe(true)
  await expect.poll(() => page.locator('.tool-card').count()).toBeLessThan(120)
  await checkScroll(page, '.tool-card')
  const width = page.viewportSize()!.width
  const listHeight = () => list.evaluate((el) => el.clientHeight)
  const before = await listHeight()
  await page.setViewportSize({ width, height: 660 })
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  expect(await listHeight()).toBe(before)
  await page.setViewportSize({ width: width < 720 ? 844 : 375, height: width < 720 ? 390 : 812 })
  await expect.poll(() => list.locator('[data-compact]').count()).toBeGreaterThan(2)
  await checkScroll(page, '.tool-card')
  await page.evaluate(() => scrollTo(0, 0))
  const open = page.getByRole('button', { name: '查看工具详情 画板 0', exact: true })
  await open.click()
  await expect(page.getByRole('dialog')).toContainText('画板 0')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(starts).toEqual(Array.from({ length: 10 }, (_, i) => 20 * i))
})

test('取消和撤销首条收藏时保留远端占位，滚动后展示最新记录', async ({ page }) => {
  await setup(page)
  await page.route('**/api/tools/favorites', (r) =>
    r.fulfill({ json: { items: Array.from({ length: 120 }, (_, i) => tool(i)) } }),
  )
  await page.route('**/api/tools/*/favorite', (r) => r.fulfill({ json: {} }))
  await page.goto('/account?tab=favorites')
  const list = page.locator('.virtual-list')
  await expect(list).toHaveAttribute('data-count', '120')
  await expect(list.locator('[data-compact]').first()).toBeAttached()
  await list.evaluate((el) => {
    const observer = new MutationObserver(() => {
      el.setAttribute(
        'data-peak',
        String(Math.max(Number(el.getAttribute('data-peak')), el.querySelectorAll('.tool-card').length)),
      )
    })
    observer.observe(el, { childList: true, subtree: true })
  })
  await list.locator('.favorite').first().click()
  await expect(list).toHaveAttribute('data-count', '119')
  await expect(list.locator('.tool-name').first()).toHaveText('画板 1')
  await page.getByRole('button', { name: '撤销', exact: true }).click()
  await expect(list).toHaveAttribute('data-count', '120')
  await expect(list.locator('.tool-name').first()).toHaveText('画板 0')
  expect(Number(await list.getAttribute('data-peak'))).toBeLessThan(100)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(page.getByTitle('画板 119', { exact: true })).toBeVisible()
})

test('个人中心四类长列表双向滚动高度不变，查看原因不改变行高', async ({ page, calls }) => {
  await setup(page)
  const records: Record<string, [string, (i: number) => unknown]> = {
    unlocked: [
      'resources/unlocked',
      (i) => ({
        id: String(i),
        title: '资料 ' + i,
        source: '学习',
        type: 'pan',
        available: true,
        unlockedAt: createdAt,
      }),
    ],
    favorites: ['tools/favorites', tool],
    transactions: [
      'points/transactions',
      (i) => ({
        id: String(i),
        kind: 'unlock',
        delta: -1,
        balance: i,
        createdAt,
        note: i % 2 ? '资料' : undefined,
      }),
    ],
    submissions: [
      'tools/mine',
      (i) => ({
        id: String(i),
        revision: 1,
        candidate: tool(i),
        visible: false,
        status: 'rejected',
        createdAt,
        reason: '请核对网址。'.repeat(150),
        hiddenReason: '原版链接失效。',
      }),
    ],
  }
  for (const [tab, [path, make]] of Object.entries(records)) {
    await page.route('**/api/' + path + '*', (r) =>
      r.fulfill({ json: { items: Array.from({ length: 160 }, (_, i) => make(i)) } }),
    )
    await page.goto('/account?tab=' + tab)
    await expect(page.locator('.virtual-list')).toHaveAttribute('data-count', '160')
    if (tab === 'submissions') {
      const row = page.locator('.submission').first()
      const height = await row.evaluate((el) => el.clientHeight)
      await row.locator('.reason-trigger').click()
      const panel = page.locator('.reason-panel')
      await expect(panel).toBeInViewport({ ratio: 1 })
      await expect(panel.locator('.el-popover__title, h3')).toHaveText(['退回原因', '隐藏原因'])
      expect(
        await panel.locator('.reason-body').evaluate((el) => el.scrollHeight > el.clientHeight),
      ).toBe(true)
      expect(await row.evaluate((el) => el.clientHeight)).toBe(height)
      await panel.locator('p').last().scrollIntoViewIfNeeded()
      await expect(panel.locator('p').last()).toBeInViewport()
      const close = panel.getByRole('button', { name: '关闭' })
      if (page.viewportSize()!.width <= 720) {
        await expect(close).toBeInViewport()
        await close.click()
      } else {
        await expect(close).toHaveCount(0)
        await page.keyboard.press('Escape')
      }
      await expect(panel).toHaveCount(0)
    }
    const selector = tab === 'favorites' ? '.tool-card' : '.account-row'
    await checkScroll(page, selector)
    expect(await page.locator(selector).count()).toBeLessThan(120)
    if (tab === 'unlocked') {
      const row = page.locator('.unlocked-row').filter({ hasText: '资料 103' })
      await row.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
      const y = () => row.evaluate((el) => el.getBoundingClientRect().top)
      const before = await y()
      await page.route('**/api/resource/103', (r) =>
        r.fulfill({
          json: {
            id: '103',
            title: '资料 103',
            type: 'pan',
            source: '学习',
            cost: 0,
            balance: 0,
            isUnlocked: true,
          },
        }),
      )
      await page.route('**/api/resource/103/detail', (r) =>
        r.fulfill({ json: { url: 'https://example.org/103' } }),
      )
      await row.locator('.open-resource').click()
      await expect(page.locator('.resource-heading')).toBeVisible()
      await page.locator('.return').click()
      await expect(row).toBeInViewport()
      await expect.poll(async () => Math.abs((await y()) - before)).toBeLessThanOrEqual(1)
    }
    await page.evaluate(() => scrollTo(0, 0))
    if (tab === 'submissions') {
      await expect(page.locator('.reason-trigger').first()).toHaveAttribute('aria-expanded', 'false')
    }
  }
})

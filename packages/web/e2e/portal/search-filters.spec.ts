import { test, expect, config } from '../fixtures/portal'
import { choose } from '../fixtures/fields'
const panTypes = [
  '百度网盘',
  '夸克网盘',
  '阿里云盘',
  '天翼云盘',
  '迅雷云盘',
  '115网盘',
  '123云盘',
  '移动云盘',
  'UC网盘',
].map((label, i) => ({
  label,
  enabled: true,
  code: ['baidu', 'quark', 'aliyun', 'tianyi', 'xunlei', '115', '123', 'mobile', 'uc'][i],
}))
const examples = [
  ['摄影后期入门教程 · 从 RAW 调色到成片', 'baidu', '影像课堂'],
  ['Python 编程入门教程（含练习与示例代码）', 'quark', 'yunso'],
  ['Illustrator 矢量插画教程与配套素材', 'aliyun', '设计资料库'],
  ['Excel 办公效率提升教程｜函数、数据透视表与自动化报表', 'tianyi', '效率手册'],
  ['十点课堂的 PS 教程', 'quark', 'yunso'],
  ['视频剪辑基础教程 · 调色与音频处理', 'baidu', '影像课堂'],
  ['风光摄影教程与 Lightroom 调色预设', 'baidu', '摄影笔记'],
  ['剪映常用转场教程', 'xunlei', '公开课'],
  ['摄影布光实战教程', '115', '摄影笔记'],
  ['色彩搭配教程', '123', '每日设计'],
  ['零基础学习 Blender 建模教程', 'aliyun', '设计资料库'],
  ['数据分析实战教程：可视化与案例讲解', 'quark', '公开课'],
  ['手绘水彩教程与练习素材', 'quark', '每日设计'],
  ['人像精修教程 · 光影、质感与色彩', 'quark', '摄影笔记'],
  ['零基础手机剪辑教程与素材包', 'quark', '影像课堂'],
  ['产品设计教程：从线框图到交互原型', 'quark', '每日设计'],
  ['日语入门教程与跟读练习', 'quark', '公开课'],
]
test('所有支持的网盘和磁力链接在明暗主题下都有独立的标签背景', async ({ page, calls }) => {
  const drives = [
    ...panTypes,
    { code: 'pikpak', label: 'PikPak', enabled: true },
    { code: 'magnet', label: '磁力链接', enabled: true },
    { code: 'guangya', label: '光鸭云盘', enabled: true },
  ]
  await page.route('**/api/config/public', (r) => r.fulfill({ json: { ...config, panTypes: drives } }))
  await page.route('**/api/search?*', (r) =>
    r.fulfill({
      json: {
        items: drives.map(({ code, label }) => ({ id: code, type: code, title: label + '教程' })),
        total: drives.length,
      },
    }),
  )
  await page.goto('/search?keyword=教程')
  const tags = page.locator('.result .disk')
  await expect(tags).toHaveCount(drives.length)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
    const colors = await tags.evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))
    expect(new Set(colors).size).toBe(drives.length)
  }
  expect(calls).toContain('GET /me')
})
test('首搜等待时切换网盘，切回全部用原凭证读取最新结果，凭证被拒可按原条件重试', async ({
  page,
  calls,
}) => {
  const hits: URLSearchParams[] = []
  let resume!: () => void
  const pending = new Promise<void>((resolve) => {
    resume = resolve
  })
  await page.route('**/api/search?*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    hits.push(params)
    const type = params.get('type')
    if (hits.length === 1) await pending
    if (type === 'cloud' && params.has('snapshot'))
      return route.fulfill({
        status: 400,
        json: { code: 'CURSOR_INVALID', message: '筛选凭证无效' },
      })
    const rows = config.panTypes.map(({ code, label }) => ({ id: code, title: label, type: code }))
    return route.fulfill({
      json: {
        items: rows.filter((row) => !type || type === row.type),
        total: type ? 1 : 2,
        typeCounts: { drive: 1, cloud: 1 },
        snapshot: type === 'cloud' ? 'new' : 'first',
      },
    })
  })
  await page.goto('/search?keyword=教程')
  await expect.poll(() => hits.length).toBe(1)
  const rail = page.locator('.drive-shortcuts')
  await rail.locator('[data-drive=drive]').click()
  await expect(rail.locator('[data-drive=drive]')).toHaveAttribute('aria-pressed', 'true')
  resume()
  await expect(page.locator('.result-title')).toHaveText('测试网盘')
  await rail.locator('button').first().click()
  await expect(page.locator('.result-title')).toHaveCount(2)
  expect(hits).toHaveLength(3)
  expect(hits[2].get('snapshot')).toBe('first')
  expect(hits[2].has('type')).toBe(false)
  await rail.locator('[data-drive=cloud]').click()
  await expect(page.locator('.end')).toContainText('筛选凭证无效')
  await page.locator('.end button').click()
  await expect(page.locator('.result-title')).toHaveText('云盘乙')
  expect(hits).toHaveLength(5)
  expect(hits[3].get('snapshot')).toBe('first')
  expect(hits[4].get('type')).toBe('cloud')
  expect(hits[4].has('snapshot')).toBe(false)
  expect(calls).not.toContain('POST /auth/qrcode')
})
test('桌面三位数网盘条数不挤掉名称', async ({ page, viewport, calls }) => {
  test.skip(viewport!.width !== 1440)
  await page.route('**/api/config/public', (r) => r.fulfill({ json: { ...config, panTypes } }))
  const typeCounts = Object.fromEntries(panTypes.map(({ code }) => [code, 300]))
  await page.route('**/api/search?*', (r) => r.fulfill({ json: { items: [], total: 2700, typeCounts } }))
  await page.goto('/search?keyword=测试')
  const rail = page.locator('.drive-shortcuts')
  await expect(rail.locator('small').first()).toHaveText('2700')
  for (const label of ['更多', '移动云盘']) {
    if (label !== '更多') {
      await page.locator('#diskBtn').click()
      await page.locator('.disk-chip').filter({ hasText: label }).click()
    }
    await expect(page.locator('.more-label')).toHaveText(label)
    await expect(rail.locator('small').first()).toHaveText('2700')
    for (const width of [721, 959, 960, 980, 1040, 1041, 1440]) {
      await page.setViewportSize({ width, height: 850 })
      await expect(rail.locator('button')).toHaveCount(width < 960 ? 5 : 7)
      const clipped = await page
        .locator('.drive-shortcuts button span, .more-label')
        .evaluateAll((labels) =>
          labels.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent),
        )
      expect.soft(clipped, label + ' ' + width).toEqual([])
    }
  }
})

test('网盘分组与单选复用同一轮搜索', async ({ page, viewport }, info) => {
  const mobile = viewport!.width <= 720
  const hits: URLSearchParams[] = []
  const sizes = [52, 36, 24, 9, 4, 2, 1, 0, 0]
  const entries = examples.map(([title, type, source], i) => ({
    title,
    type,
    source,
    id: 'row' + i,
    isUnlocked: i === 2,
    publishedAt: '2026-12-' + (27 - i) + 'T01:00:00Z',
    sizeBytes: i % 3 === 0 ? 879000000 : undefined,
  }))
  await page.route('**/api/me', (r) => r.fulfill({ status: 401, json: { code: 'UNAUTHORIZED' } }))
  await page.route('**/api/config/public', (r) => r.fulfill({ json: { ...config, panTypes } }))
  let resume!: () => void
  const pending = new Promise<void>((resolve) => {
    resume = resolve
  })
  await page.route('**/api/search?*', async (r) => {
    const q = new URL(r.request().url()).searchParams
    hits.push(q)
    const types = q.getAll('type')
    if (hits.length === 2) await pending
    const typeCounts = Object.fromEntries(
      panTypes.map(({ code }, i) => [
        code,
        q.get('range') === 'day' ? Math.floor(sizes[i] / 4) : sizes[i],
      ]),
    )
    const total = Object.entries(typeCounts).reduce(
      (sum, [code, n]) => sum + (!types.length || types.includes(code) ? n : 0),
      0,
    )
    const matches = entries.filter((row) => !types.length || types.includes(row.type))
    const grouped = q.get('group') === 'drive'
    const items = Array.from({ length: matches.length ? Math.min(20, total) : 0 }, (_, i) => {
      const row = matches[i % matches.length]
      return {
        ...row,
        id: String(i),
        title: i < matches.length ? row.title : row.title + ' · 第' + (i + 1) + '课',
      }
    })
    await r.fulfill({
      json: {
        grouped,
        items: grouped
          ? panTypes.flatMap(({ code }) => items.filter((item) => item.type === code).slice(0, 3))
          : items,
        nextCursor: !grouped && total > 20 ? 'next' : undefined,
        partial: true,
        total,
        typeCounts,
        snapshot: 'round-one',
      },
    })
  })
  const shot = async (key: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    await page.screenshot({ path: info.outputPath(key + '.png'), animations: 'disabled' })
  }
  await page.goto('/search?keyword=教程')
  const rail = page.locator('.drive-shortcuts')
  const count = page.locator('.result-count')
  await expect(count).toContainText('已找到 128 条')
  if (mobile) {
    const toolbar = await page.locator('.search-toolbar').boundingBox()
    const main = await page.locator('#main').boundingBox()
    expect(toolbar!.x).toBeCloseTo(0, 0)
    expect(toolbar!.width).toBeCloseTo(main!.width, 0)
    expect((await page.locator('.drive-group').first().boundingBox())!.x).toBeGreaterThan(0)
  }
  await expect(rail.locator('[data-drive=quark]')).toContainText('36')
  const checkCounts = async (selector: string) => {
    const counts = page.locator(selector)
    expect(await counts.count()).toBeGreaterThan(0)
    const misaligned = await counts.evaluateAll((items) =>
      items.flatMap((count) => {
        const label = count.previousElementSibling!
        const a = label.getBoundingClientRect()
        const b = count.getBoundingClientRect()
        const line = parseFloat(getComputedStyle(label).lineHeight)
        const sameCenter = Math.abs(a.top + a.height / 2 - b.top - b.height / 2) < 0.5
        return sameCenter && Math.abs(b.height - line) < 0.5 ? [] : [label.textContent]
      }),
    )
    expect(misaligned).toEqual([])
  }
  await checkCounts('.drive-shortcuts small')
  expect(
    await rail
      .locator('button span')
      .evaluateAll((labels) => labels.every((el) => el.scrollWidth <= el.clientWidth)),
  ).toBeTruthy()
  await shot('initial')
  const options = page.locator('.result-options')
  expect(
    await options.evaluate((el) => el.scrollWidth <= el.clientWidth && el.clientHeight < 55),
  ).toBeTruthy()
  await expect(page.locator('.drive-group').first().locator('h2')).toHaveText('百度网盘')
  const badges = page.locator('.drive-heading small')
  const backgrounds = await badges.evaluateAll((els) =>
    els.map((el) => getComputedStyle(el).backgroundColor),
  )
  expect(backgrounds.length).toBeGreaterThan(1)
  expect(new Set(backgrounds).size).toBe(1)
  await page.getByRole('button', { name: '查看全部夸克网盘' }).click()
  await expect(count).toContainText('筛选中')
  await expect(page.locator('.refresh-progress')).toHaveCount(0)
  await shot('loading')
  resume()
  await expect(count).toContainText('已找到 36 条')
  expect(hits[1].get('snapshot')).toBe('round-one')
  expect(hits[1].has('supplement')).toBe(false)
  expect(page.url()).not.toContain('round-one')
  await shot('selected')
  await page.locator('#diskBtn').click()
  await expect(page.locator('.disk-chip.active')).toContainText('36')
  await expect(page.locator('.find .bar')).toHaveCSS('height', mobile ? '46px' : '48px')
  await expect(page.locator('.disk-chip.active')).toHaveCSS('height', mobile ? '42px' : '38px')
  await expect(page.locator('.disk-chip.active')).toHaveCSS('font-size', '14px')
  await expect(page.locator('.drive-list')).toHaveCSS('gap', '6px')
  await expect(page.locator('.disk-chip.active svg')).toHaveCount(0)
  await checkCounts('.disk-chip small')
  await expect(page.locator('.disk-chip.empty')).toHaveCount(2)
  await shot('panel')
  await page.locator('.disk-chip.active').click()
  await expect(page.locator('#diskMenu')).toHaveCount(0)
  expect(hits).toHaveLength(2)
  // 选中单盘期间有一条资源被下架，切回全部须从同一任务重新读取。
  sizes[0]--
  await rail.locator('button').first().click()
  await expect(count).toContainText('已找到 127 条')
  await expect(rail.locator('[data-drive=baidu]')).toContainText('51')
  expect(hits).toHaveLength(3)
  await choose(page, '时间范围', 'day')
  await expect(rail.locator('[data-drive=quark]')).toContainText('9')
  await choose(page, '排序', 'relevance')
  await expect.poll(() => hits.length).toBe(5)
  expect(hits.slice(1).every((q) => q.get('snapshot') === 'round-one')).toBeTruthy()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await shot('dark')
  await expect(page.getByRole('group', { name: '结果布局' })).toHaveCount(0)
  if (mobile) {
    await page.locator('#diskBtn').click()
    await page.locator('.disk-chip').nth(7).click()
    const chosen = rail.locator('[data-drive="123"]')
    await expect(chosen).toBeInViewport({ ratio: 1 })
    const all = rail.locator('button').first()
    await expect(all).toBeInViewport({ ratio: 1 })
    expect((await chosen.boundingBox())!.x).toBeGreaterThanOrEqual(
      (await all.boundingBox())!.x + (await all.boundingBox())!.width - 1,
    )
    await all.click()
    await expect(rail.locator('[aria-pressed=true]')).toContainText('全部')
    await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBe(0)
  }
  await page.getByRole('combobox', { name: '搜索资料' }).press('Enter')
  await expect.poll(() => hits.at(-1)?.has('snapshot')).toBe(false)
})

test('手机横滑浏览网盘时，后台更新数量保留网盘栏位置', async ({ page, viewport, calls }) => {
  test.skip(viewport!.width > 720)
  let release!: () => void
  const ready = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/config/public', (r) => r.fulfill({ json: { ...config, panTypes } }))
  await page.route('**/api/search?*', async (r) => {
    const poll = new URL(r.request().url()).searchParams.has('poll')
    const data = {
      items: [{ id: 'a', type: 'baidu', title: '摄影' }],
      snapshot: 'task',
      grouped: true,
      running: !poll,
      total: poll ? 8 : 1,
      typeCounts: { baidu: poll ? 8 : 1 },
    }
    if (!poll) return r.fulfill({ json: data })
    await ready
    return r.fulfill({
      contentType: 'text/event-stream',
      body: 'data: ' + JSON.stringify(data) + '\n\n',
    })
  })
  await page.goto('/search?keyword=摄影')
  await expect(page.locator('.drive-heading small')).toHaveText('1')
  const rail = page.locator('.drive-shortcuts')
  const left = await rail.evaluate((el) => {
    el.scrollLeft = 160
    return el.scrollLeft
  })
  expect(left).toBeGreaterThan(0)
  release()
  await expect(page.locator('.drive-heading small')).toHaveText('8')
  expect(await rail.evaluate((el) => el.scrollLeft)).toBe(left)
  expect(calls).toContain('GET /me')
})

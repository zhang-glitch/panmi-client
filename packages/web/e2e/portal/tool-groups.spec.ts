import { test, expect, config } from '../fixtures/portal'
import { expectLinkHover } from '../fixtures/linkAction'

const categories = [
  ['ai', 'AI 助手'],
  ['dev', '开发工具'],
  ['productivity', '效率办公'],
  ['design', '设计创意'],
  ['media', '影音媒体'],
  ['education', '学习教育'],
  ['storage', '网盘存储'],
  ['browser', '浏览器扩展'],
  ['data', '数据图表'],
  ['utility', '实用查询'],
  ['collaboration', '沟通协作'],
  ['other', '其他'],
].map(([code, label]) => ({ code, label }))
const examples = [
  ['知问助手', 'ask', '梳理文档重点，围绕原文提问，快速定位参考段落。', '文档', '部分免费'],
  ['灵感画室', 'canvas', '用文字描述画面，生成插画和设计灵感图。', '绘图', '需注册'],
  ['语音速记', 'voice', '把会议录音整理成逐字稿和行动清单。', '转写', '效率'],
  ['译文对照', 'translate', '中英文段落对照翻译，支持导出双语文档。', '翻译', '免费'],
  ['代码搭档', 'pair', '根据上下文补全代码，解释函数和报错信息。', '编程', '开源'],
  ['思维导图', 'mindmap', '将长文整理为结构清晰、可编辑的思维导图。', '笔记', '免费'],
  ['笔记整理', 'note', '整理笔记', '笔记', '免费'],
  ['图片增强', 'photo', '放大图片', '图片', '免费'],
  ['JSON 格式化', 'json', '美化数据结构并定位格式错误。', '开源', '免费'],
  ['正则调试器', 'regex', '高亮匹配结果，逐步调试正则表达式。', '调试', '免登录'],
  ['接口测试', 'api', '发送请求、查看响应与调试接口。', '调试', '免费'],
  ['Markdown 笔记', 'memo', '用轻量语法快速记录想法。', '笔记', '免费'],
  ['灵感配色', 'palette', '从图片中提取配色。', '配色', '免登录'],
  ['音频剪辑', 'cut', '剪切音频片段，合并多条音轨。', '影音', '免费'],
  ['在线词典', 'dict', '查词、例句和发音。', '学习', '免费'],
  ['文件整理', 'drive', '按文件类型和时间整理目录。', '文件', '免费'],
]
test('按配置顺序分组，导航切换、展开与全部结果搜索', async ({ page, viewport }, info) => {
  const width = viewport!.width
  const limit = width <= 720 ? 3 : 6
  const shot = async (name: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    await page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' })
  }
  const items = examples.map(([name, id, description, ...tags], i) => ({
    name,
    id,
    description,
    tags,
    category: categories[i < 8 ? 0 : i < 11 ? 1 : i - 9].code,
    url: 'https://' + id + '.example.org',
    submittedBy: 'author',
    submitterName: '小林',
    isFavorite: i === 1,
  }))
  let requests = 0
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'tester', nickname: '读者', role: 'user' } }),
  )
  await page.route('**/api/messages/unread-count', (r) => r.fulfill({ json: { count: 0 } }))
  await page.route('**/api/config/public', (r) =>
    r.fulfill({
      json: {
        ...config,
        tools: {
          ...config.tools,
          categories,
          suggestedTags: ['免费', '开源', '免登录', '国内可用', '浏览器插件', 'AI 驱动'],
        },
      },
    }),
  )
  await page.route('**/api/tools?*', (r) => {
    requests++
    const query = new URL(r.request().url()).searchParams
    const n = Number(query.get('preview'))
    if (n) {
      expect(n).toBe(limit)
      const groups = categories
        .map(({ code }) => ({ category: code, total: items.filter((t) => t.category === code).length }))
        .filter((g) => g.total)
        .reverse()
      return r.fulfill({
        json: {
          groups,
          total: items.length,
          items: groups.flatMap((g) => items.filter((t) => t.category === g.category).slice(0, n)),
        },
      })
    }
    const rows = items.filter(
      (t) =>
        (!query.get('category') || t.category === query.get('category')) &&
        t.name.includes(query.get('keyword') ?? ''),
    )
    return r.fulfill({ json: { items: rows, total: rows.length } })
  })
  await page.goto('/tools')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const cards = page.locator('.tool-card')
  await expect(page.locator('.group-heading h2').first()).toHaveText('AI 助手')
  await expect(page.locator('.category-section').first().locator('.tool-card')).toHaveCount(limit)
  await expect(button('全部分类')).toContainText('16')
  expect(requests).toBe(1)
  await shot('overview')
  if (width <= 980) {
    await button('展开分类').click()
    const sheet = page.getByRole('dialog', { name: '选择分类' })
    await expect(sheet.getByRole('button', { name: '其他', exact: true })).toBeInViewport()
    await expect(sheet.getByRole('button', { name: 'AI 助手', exact: true })).toContainText('8 个')
    await expect(sheet.locator('[aria-pressed="true"] .check')).toBeVisible()
    await shot('expanded')
    await button('关闭分类').click()
    await expect(sheet).toBeHidden()
    await expect(button('展开分类')).toBeFocused()
  }
  await expectLinkHover(button('查看全部AI 助手'))
  await button('查看全部AI 助手').click()
  await expect(cards).toHaveCount(8)
  await expect(button('AI 助手')).toHaveAttribute('aria-pressed', 'true')
  await shot('selected')
  await page.getByLabel('搜索工具').fill('图片增强')
  await expect(cards).toHaveCount(1)
  await expect(cards.first()).toContainText('图片增强')
  await button('清空筛选').click()
  await expect(page.locator('.group-heading').first()).toBeVisible()
  await page.locator('.category-section').last().scrollIntoViewIfNeeded()
  await expect(page.locator('.category-nav')).toBeInViewport()
  await button('开发工具').click()
  await expect(cards).toHaveCount(3)
  await expect(page.locator('.result-bar')).toBeInViewport()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await button('全部分类').click()
  await expect(page.locator('.group-heading').first()).toBeVisible()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await shot('night')
})

test('全部分类都有数据时只加载预览，管理员菜单按需挂载，选分类后按页加载', async ({
  page,
  viewport,
}) => {
  const width = viewport!.width
  const limit = width <= 720 ? 3 : 6
  const groups = categories.map(({ code }) => ({ category: code, total: 1000 }))
  const sample = (category: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: category + i,
      category,
      name: category + ' 工具 ' + i,
      description: '用于测试分组浏览的工具',
      url: 'https://example.org/' + category + i,
      tags: ['免费', '开源'],
      isFavorite: false,
      submitterName: '小林',
    }))
  const queries: string[] = []
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'test', role: 'admin', nickname: '管理员' } }),
  )
  await page.route('**/api/messages/unread-count', (r) => r.fulfill({ json: { count: 0 } }))
  await page.route('**/api/config/public', (r) =>
    r.fulfill({ json: { ...config, tools: { ...config.tools, categories } } }),
  )
  await page.route('**/api/tools?*', async (r) => {
    const url = new URL(r.request().url())
    queries.push(url.search)
    const category = url.searchParams.get('category')
    if (category && url.searchParams.get('cursor') === 'second')
      return r.fulfill({ json: { items: sample(category, 23).slice(20) } })
    if (category)
      return r.fulfill({ json: { items: sample(category, 20), total: 23, nextCursor: 'second' } })
    return r.fulfill({
      json: {
        items: groups.flatMap((g) => sample(g.category, limit)),
        total: groups.length * 1000,
        groups,
      },
    })
  })
  await page.goto('/tools')
  await expect(page.locator('.tool-card')).toHaveCount(limit * categories.length)
  await expect(page.locator('.el-dropdown-menu__item')).toHaveCount(0)
  await expect(page.locator('.result-bar')).toContainText('12000')
  expect(queries).toEqual(['?preview=' + limit])
  await page.locator('.tool-card').last().scrollIntoViewIfNeeded()
  await expect(page.locator('.category-nav')).toBeInViewport()
  if (width <= 980) await page.getByRole('button', { name: '展开分类', exact: true }).click()
  const nav = page.locator(width <= 980 ? '.category-sheet' : '.category-list')
  await nav.getByRole('button', { name: '开发工具', exact: true }).click()
  await expect(page.locator('.tool-card')).toHaveCount(20)
  await expect(page.locator('.tool-card').first()).toContainText('dev 工具')
  await expect(page.locator('.result-bar')).toBeInViewport({ ratio: 1 })
  expect(queries).toEqual(['?preview=' + limit, '?category=dev'])
  await page.locator('.end .page-trigger').scrollIntoViewIfNeeded()
  await expect(page.locator('.tool-card')).toHaveCount(23)
  expect(queries.at(-1)).toBe('?category=dev&cursor=second')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
})

test('搜索工具接近底部续页，失败保留结果，重试去重，末页停止', async ({ page }) => {
  const items = Array.from({ length: 42 }, (_, id) => ({
    id: String(id),
    name: '画板 ' + id,
    tags: ['设计'],
    category: 'design',
    url: 'https://example.org/' + id,
    description: '多人协作画板',
  }))
  const cursors: string[] = []
  await page.route('**/api/config/public', (r) => r.fulfill({ json: config }))
  await page.route('**/api/me', (r) => r.fulfill({ status: 401, json: {} }))
  await page.route('**/api/tools?*', (r) => {
    const params = new URL(r.request().url()).searchParams
    if (params.get('keyword') === '单页') return r.fulfill({ json: { items: items.slice(0, 2) } })
    if (params.get('keyword') !== '画板') return r.fulfill({ json: { items: [] } })
    const cursor = params.get('cursor') || ''
    cursors.push(cursor)
    if (cursors.length === 2) return r.fulfill({ status: 503, json: { message: '暂时不可用' } })
    if (cursor === 'b') return r.fulfill({ json: { items: items.slice(39) } })
    return r.fulfill({
      json: cursor
        ? { items: items.slice(19, 39), nextCursor: 'b' }
        : { items: items.slice(0, 20), total: items.length, nextCursor: 'a' },
    })
  })
  await page.goto('/tools')
  await page.getByLabel('搜索工具').fill('画板')
  const cards = page.locator('.tool-card')
  await expect(cards).toHaveCount(20)
  expect(cursors).toEqual([''])
  await page.locator('.end .page-trigger').evaluate((el) => {
    window.scrollBy({ top: el.getBoundingClientRect().top - innerHeight + 90, behavior: 'instant' })
  })
  await expect(page.locator('.end')).toContainText('暂时不可用')
  await expect(cards).toHaveCount(20)
  await page.locator('.end').getByRole('button', { name: '重试' }).click()
  await expect(page.locator('.virtual-list')).toHaveAttribute('data-count', '39')
  await page.locator('.end .page-trigger').scrollIntoViewIfNeeded()
  await expect(page.locator('.virtual-list')).toHaveAttribute('data-count', '42')
  await expect(cards.last()).toContainText('画板 41')
  await expect(page.locator('.end .page-finished')).toHaveText('没有更多了')
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(cards.first()).toContainText('画板 0')
  await expect(page.locator('.end button')).toHaveCount(0)
  expect(cursors).toEqual(['', 'a', 'a', 'b'])
  await page.getByLabel('搜索工具').fill('单页')
  await expect(cards).toHaveCount(2)
  await expect(page.locator('.end')).toHaveCount(0)
})

test('工具库整批更新失败时清空旧卡片，居中显示说明和图标重试按钮', async ({ page, calls }, info) => {
  const item = { id: 'one', category: 'dev', name: '开发助手', tags: [], url: 'https://example.org' }
  const requests: string[] = []
  await page.route('**/api/config/public', (route) =>
    route.fulfill({ json: { ...config, tools: { ...config.tools, categories } } }),
  )
  await page.route('**/api/tools?*', (route) => {
    const query = new URL(route.request().url()).searchParams
    requests.push(query.toString())
    if (requests.length === 2)
      return route.fulfill({ status: 503, json: { message: '服务暂时不可用，请稍后重试' } })
    return route.fulfill({
      json: query.has('preview')
        ? { items: [item], groups: [{ category: 'dev', total: 2 }] }
        : { items: [item], total: 1 },
    })
  })
  await page.goto('/tools')
  await expect(page.locator('.tool-card')).toHaveCount(1)
  await page.locator('.group-heading button').click()
  const error = page.locator('.catalog-results .retry-note')
  await expect(error.getByRole('alert')).toHaveText('服务暂时不可用')
  await expect(page.locator('.tool-card, .group-heading, .catalog-empty, .tool-count')).toHaveCount(0)
  const retry = error.getByRole('button', { name: '重试' })
  await expect(retry).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(retry.locator('svg')).toHaveCount(1)
  expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(
    page.viewportSize()!.width <= 720 ? 44 : 36,
  )
  if (page.viewportSize()!.width <= 720) {
    const positions = await error.evaluate((el) => {
      const [message, button] = Array.from(el.children)
      const center = (node: Element) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        const box = range.getBoundingClientRect()
        return box.y + box.height / 2
      }
      return { message: center(message), button: center(button.querySelector('span')!) }
    })
    expect(positions.message).toBeCloseTo(positions.button, 2)
    await expect(error.getByRole('alert')).toHaveCSS('color', 'rgb(164, 37, 66)')
    await expect(retry).toHaveCSS('color', 'rgb(37, 93, 157)')
  }
  await page.screenshot({ path: info.outputPath('retry.png'), animations: 'disabled' })
  await retry.click()
  await expect(page.locator('.tool-card')).toHaveCount(1)
  await expect(error).toHaveCount(0)
  expect(requests.slice(1)).toEqual(['category=dev', 'category=dev'])
  expect(calls).toContain('GET /me')
})

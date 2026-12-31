import { test, expect, config } from '../fixtures/portal'
import { choose, toggleToolTag } from '../fixtures/fields'
const examples = [
  [
    '轻绘画板',
    'board',
    'design',
    '用画笔、形状和便签整理灵感，支持将画布导出为图片。',
    '免费',
    '无需注册',
  ],
  ['代码排版', 'code', 'dev', '格式化 JSON 和常用代码片段，快速定位格式错误。', '开源', '免费'],
  [
    '云端笔记',
    'notes',
    'productivity',
    '把碎片笔记整理成文档，支持 Markdown 和多端同步。',
    '需注册',
    '笔记',
  ],
  ['灵感配色', 'color', 'design', '从图片提取主色，生成适合网页和插画的调色板。', '免费', '配色'],
  ['音频剪辑台', 'audio', 'media', '剪切音频、调整音量并转换格式。', '音频', '无需注册'],
  ['阅读清单', 'read', 'education', '记录阅读进度，按主题整理书摘和学习资料。', '学习', '开源'],
]
test('收藏请求未返回时保留爱心和按钮位置，失败时在详情中恢复', async ({ page }, info) => {
  if (page.viewportSize()?.width === 320) await page.setViewportSize({ width: 320, height: 600 })
  const item = {
    id: 'board',
    name: '轻绘画板 · 在线草图与思维导图协作工具',
    description:
      '用画笔、形状和便签整理灵感，支持将画布导出为图片。可以邀请成员同时编辑，或生成仅供查看的链接。',
    submitterName: '小林',
    listedAt: '2026-12-23T00:00:00Z',
    url: 'https://board.example.org',
    category: 'design',
    tags: ['免费'],
  }
  await page.route('**/api/config/public', (r) => r.fulfill({ json: config }))
  await page.route('**/api/me', (r) => r.fulfill({ json: { id: 'reader', role: 'user' } }))
  await page.route('**/api/messages/unread-count', (r) => r.fulfill({ json: { count: 0 } }))
  await page.route('**/api/tools?*', (r) => r.fulfill({ json: { items: [item], total: 1 } }))
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/tools/board/favorite', async (r) => {
    await pending
    await r.fulfill({ status: 503, json: { message: '收藏失败，请稍后重试' } })
  })
  await page.goto('/tools')
  const heart = page.locator('.favorite')
  await page.locator('.more').click()
  const save = page.locator('.save-tool')
  await expect(save).toBeVisible()
  const width = await save.evaluate((el) => el.clientWidth)
  await save.click()
  try {
    await expect(save).toHaveText('已收藏')
    await expect(save).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(heart).toHaveAttribute('aria-pressed', 'true')
    await expect(save).toBeDisabled()
    await expect(page.locator('.brand-loading')).toHaveCount(0)
    expect(await save.evaluate((el) => el.clientWidth)).toBe(width)
    await page.screenshot({ path: info.outputPath('favorite.png'), animations: 'disabled' })
  } finally {
    release()
  }
  await expect(save).toHaveText('收藏')
  await expect(heart).toHaveAttribute('aria-pressed', 'false')
  await expect(save).toBeEnabled()
  const failure = page.getByRole('alert')
  await expect(failure).toContainText('收藏失败')
  const alertBox = (await failure.boundingBox())!
  expect(alertBox.y + alertBox.height).toBeLessThan((await save.boundingBox())!.y)
})

test('工具发现与快捷管理', async ({ page, viewport }, info) => {
  const width = viewport!.width
  await page.route('**/api/messages/unread-count', (r) => r.fulfill({ json: { count: 0 } }))
  const categories = ['设计', '开发', '办公效率', '影音', '学习'].map((label, i) => ({
    label,
    code: ['design', 'dev', 'productivity', 'media', 'education'][i],
  }))
  await page.route('**/api/config/public', (r) =>
    r.fulfill({
      json: {
        ...config,
        tools: {
          ...config.tools,
          categories,
          suggestedTags: [
            '免费',
            '开源',
            '无需注册',
            '笔记',
            '配色',
            '音频',
            '学习',
            '在线使用',
            '跨平台',
            '图片处理',
            '剪辑',
            '协作',
          ],
        },
      },
    }),
  )
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', role: 'admin', nickname: '管理员' } }),
  )
  const items = examples.map(([name, slug, category, description, ...tags], i) => ({
    name,
    id: slug,
    url: 'https://' + slug + '.example.org',
    category,
    description,
    tags,
    submittedBy: 'author',
    submitterName: '小林',
    listedAt: '2026-12-23T00:00:00Z',
    isFavorite: i === 1,
  }))
  let revision = 3
  const current = () => ({
    ...items[0],
    approved: items[0],
    status: 'approved',
    visible: true,
    revision,
    createdAt: items[0].listedAt,
  })
  await page.route('**/api/tools?*', (r) => {
    const tags = new URL(r.request().url()).searchParams.getAll('tag')
    const rows = items.filter((tool) => !tags.length || tags.some((tag) => tool.tags.includes(tag)))
    return r.fulfill({ json: { items: rows, total: rows.length } })
  })
  await page.route('**/api/admin/tools?*', (r) => {
    const id = new URL(r.request().url()).searchParams.get('id')
    const approved = items.find((item) => item.id === id)!
    return r.fulfill({ json: { items: [{ ...current(), id, approved }] } })
  })
  await page.route('**/api/tools/code', (r) => {
    expect(r.request().method()).toBe('DELETE')
    expect(r.request().headers()['if-match']).toBe('"4"')
    return r.fulfill({ json: { done: true } })
  })
  await page.route('**/api/tools/board', (r) => {
    const req = r.request()
    expect(req.method()).toBe('PUT')
    expect(req.postDataJSON().revision).toBe(revision++)
    items[0].name = req.postDataJSON().name
    return r.fulfill({ json: current() })
  })
  await page.route('**/api/admin/tools/board/visibility', (r) => {
    expect(r.request().postDataJSON()).toMatchObject({
      revision,
      visible: false,
      reason: '网址暂时失效',
    })
    return r.fulfill({ json: { ...current(), visible: false } })
  })
  await page.goto('/tools')
  const cards = page.locator('.tool-card')
  await expect(cards).toHaveCount(6)
  const card = cards.first()
  const shot = async (name: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if ([320, 375, 1440].includes(width))
      await page.screenshot({
        path: info.outputPath(name + '-' + width + '.png'),
        animations: 'disabled',
      })
  }
  await expect(page.getByRole('link', { name: '工具管理' })).toBeVisible()
  await shot('library')
  // Flex 居中只能保证行框一致。用实际笔画上下边界检查域名与外链箭头。
  const byline = card.locator('.byline')
  const image = await byline.screenshot({ scale: 'css', animations: 'disabled' })
  const offset = await byline.evaluate(async (row, png) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + png
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data
    const split = Math.round(
      row.querySelector('svg')!.getBoundingClientRect().left - row.getBoundingClientRect().left,
    )
    function center(start: number, end: number) {
      const rows: number[] = []
      for (let y = 0; y < img.height; y++)
        for (let x = start; x < end; x++)
          if (pixels[(y * img.width + x) * 4] < 190) {
            rows.push(y)
            break
          }
      return (rows[0] + rows[rows.length - 1]) / 2
    }
    return Math.abs(center(0, split) - center(split, img.width))
  }, image.toString('base64'))
  expect(offset).toBeLessThanOrEqual(1)
  await expect(card.locator('.more')).toHaveText('详情')
  await card.locator('.more').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('收录')
  await expect(dialog.locator('.save-tool')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(dialog.locator('.visit-tool')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(dialog.getByRole('link', { name: '访问工具' })).toHaveAttribute('href', items[0].url)
  await shot('detail')
  await page.keyboard.press('Escape')
  await card.getByRole('button', { name: '#免费', exact: true }).click()
  await expect(cards).toHaveCount(3)
  await toggleToolTag(page, '开源')
  await expect(cards).toHaveCount(4)
  const phone = width <= 720
  await expect(page.locator(phone ? '.active-options button' : '.tags [aria-pressed=true]')).toHaveCount(
    2,
  )
  const count = page.locator('.tool-count')
  await expect(count).toContainText('4 个')
  expect(await count.evaluate((el) => el.clientHeight < 28)).toBeTruthy()
  await expect(card.getByRole('button', { name: '#免费', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  const firstTag = page.locator(phone ? '.active-options button' : '.tags button').first()
  const searchBar = page.locator('.catalog-main label').first()
  expect((await firstTag.boundingBox())!.x).toBeCloseTo((await searchBar.boundingBox())!.x, 0)
  await expect(page.getByRole('button', { name: /清除已选的/ })).toHaveCount(0)
  await shot('tags')
  await expect(page.getByRole('button', { name: '展开标签' })).toHaveCount(0)
  const rail = page.locator(phone ? '.active-options' : '.tags')
  expect(await rail.evaluate((el) => el.scrollHeight === el.clientHeight)).toBeTruthy()
  if (phone) {
    await expect(page.locator('.phone-filter')).toBeVisible()
    await expect(card.locator('.more')).toHaveCSS('min-height', '44px')
  } else if (width <= 980) {
    expect(await rail.evaluate((el) => el.clientHeight)).toBe(44)
    await expect(firstTag).toHaveCSS('min-height', '44px')
    await expect(card.locator('.more')).toHaveCSS('min-height', '44px')
  } else {
    await rail.hover()
    await page.mouse.wheel(0, 1000)
    await expect(rail.locator('button').last()).toBeInViewport({ ratio: 1 })
    await page.mouse.wheel(0, -1000)
    await expect(firstTag).toBeInViewport({ ratio: 1 })
  }
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await shot('tags-dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await toggleToolTag(page, '开源')
  await expect(cards).toHaveCount(3)
  await page.getByRole('button', { name: '清空筛选' }).click()
  await expect(cards).toHaveCount(6)
  if (phone) {
    for (const label of ['最近更新', '最新收录']) {
      await page.locator('.phone-filter').click()
      await page.getByRole('dialog').getByText(label, { exact: true }).click()
      await page.getByText('应用筛选').click()
    }
  } else {
    await choose(page, '工具排序', 'updated')
    await choose(page, '工具排序', 'latest')
  }
  const action = async (label: string) => {
    await expect(card.locator('.tool-controls button')).toHaveText(['详情', '管理'])
    await card.locator('.menu-trigger').click()
    if (label === '编辑工具') {
      await expect(page.getByRole('menuitem', { name: label })).toBeVisible()
      await expect(card.locator('.menu-trigger')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await shot('menu')
    }
    await page.getByRole('menuitem', { name: label }).click()
    await expect(dialog).toBeVisible()
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  await action('编辑工具')
  await expect(dialog).not.toContainText('保存后')
  await expect(dialog.getByRole('button', { name: '保存修改' })).toBeInViewport({ ratio: 0.98 })
  await shot('edit')
  await dialog.locator('input').first().fill('新版画板')
  await dialog.getByRole('button', { name: '保存修改' }).click()
  await expect(card.locator('.tool-name')).toHaveText('新版画板')
  await action('删除工具')
  await expect(dialog).toContainText('移除全部版本及收藏，无法撤销')
  await expect(dialog).not.toContainText('已发奖励')
  await shot('delete')
  await dialog.getByRole('button', { name: '取消' }).click()
  await expect(cards).toHaveCount(6)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(page.locator('.success-feedback')).toHaveCount(0)
  await shot('dark')
  await action('隐藏工具')
  await expect(dialog).not.toContainText('恢复后保留原收藏')
  await expect(dialog.getByRole('button', { name: '确认隐藏' })).toBeDisabled()
  await dialog.locator('textarea').fill('网址暂时失效')
  await shot('hide')
  await dialog.getByRole('button', { name: '确认隐藏' }).click()
  await expect(cards).toHaveCount(5)
  await expect(page.locator('.result-bar')).toContainText('共 5 个')
  await action('删除工具')
  await dialog.getByRole('button', { name: '确认删除' }).click()
  await expect(cards).toHaveCount(4)
})

test('作者快捷修改后进入我的投稿，审核前公开内容和收藏保留', async ({ page }) => {
  const author = { id: 'author', role: 'user', nickname: '小林' }
  const online = {
    name: '在线画板',
    description: '浏览器绘图',
    url: 'https://board.example.org',
    category: 'design',
    tags: ['设计'],
  }
  const item = {
    ...online,
    id: 'board',
    submittedBy: author.id,
    submitterName: author.nickname,
    isFavorite: true,
  }
  let entry = {
    approved: online,
    id: item.id,
    status: 'approved',
    visible: true,
    revision: 1,
    createdAt: '2026-12-23T00:00:00Z',
  }
  await page.route('**/api/me', (r) => r.fulfill({ json: author }))
  await page.route('**/api/config/public', (r) => r.fulfill({ json: config }))
  await page.route('**/api/messages/unread-count', (r) => r.fulfill({ json: { count: 0 } }))
  await page.route('**/api/tools?*', (r) => r.fulfill({ json: { items: [item], total: 1 } }))
  await page.route('**/api/tools/mine*', (r) => r.fulfill({ json: { items: [entry] } }))
  await page.route('**/api/tools/favorites', (r) => r.fulfill({ json: { items: [item] } }))
  await page.route('**/api/tools/board', (r) => {
    const candidate = r.request().postDataJSON()
    expect(candidate).toMatchObject({
      revision: 1,
      name: '画板新版本',
      tags: ['设计', '免费', '无需注册'],
    })
    entry = Object.assign({}, entry, { status: 'pending', revision: 2, candidate })
    return r.fulfill({ json: entry })
  })
  await page.goto('/tools')
  await expect(page.locator('.tool-heading .menu-trigger')).toHaveCount(0)
  const edit = page.getByRole('button', { name: '编辑工具 在线画板' })
  await expect(edit).toHaveText('编辑')
  await edit.click()
  await expect(page.getByRole('menuitem')).toHaveCount(0)
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('工具名称').fill('画板新版本')
  await expect(dialog.getByRole('button', { name: /^(免费|无需注册)$/ })).toHaveCount(0)
  await dialog.getByPlaceholder('多个标签用逗号分隔').fill('设计，免费，无需注册')
  await dialog.getByRole('button', { name: '提交重审' }).click()
  await expect(page.locator('.submission')).toContainText('画板新版本')
  await expect(page.locator('.submission')).toContainText('待审核')
  for (const name of ['我的收藏', '全部工具']) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.locator('.tool-name')).toHaveText('在线画板')
    await expect(page.getByRole('button', { name: '取消收藏' })).toBeVisible()
  }
})

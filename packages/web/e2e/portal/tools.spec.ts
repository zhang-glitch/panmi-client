import { choose, selectScan, toggleToolTag } from '../fixtures/fields'
import { config, test, expect } from '../fixtures/portal'
test('工具详情复制后原位显示对勾，域名和按钮位置不变', async ({ page, calls }, info) => {
  if (page.viewportSize()!.width === 375)
    await page.addInitScript(() => localStorage.setItem('panmi-theme', 'dark'))
  await page.goto('/tools')
  await page.getByRole('button', { name: '查看工具详情 样例工具' }).click()
  const dialog = page.getByRole('dialog', { name: '工具详情' })
  const copy = dialog.getByRole('button', { name: '复制链接' })
  await expect(copy).toBeVisible()
  await copy.click({ trial: true })
  const position = await copy.boundingBox()
  await copy.evaluate((button) => Promise.all(button.getAnimations().map((a) => a.finished)))
  const color = await copy.locator('svg').evaluate((icon) => getComputedStyle(icon).color)
  await copy.click()
  await expect(copy.locator('svg.copied')).toHaveCSS('color', color)
  await expect(copy).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(copy).toHaveText('example.org')
  expect(await copy.boundingBox()).toEqual(position)
  await page.screenshot({ path: info.outputPath('tool-copied.png'), animations: 'disabled' })
  await expect(copy.locator('svg.copied')).toHaveCount(0)
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual([])
})
test('投稿推荐标签按可用宽度紧凑换行，选中只高亮', async ({ page, calls }, info) => {
  const suggestedTags = ['开源', '免登录', '国内可用', '需梯子', '浏览器插件', 'AI 驱动']
  await page.route('**/api/config/public', (r) =>
    r.fulfill({ json: { ...config, tools: { ...config.tools, suggestedTags } } }),
  )
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'test-reader', nickname: '读者', role: 'user' } }),
  )
  if (page.viewportSize()!.width === 320)
    await page.addInitScript(() => localStorage.setItem('panmi-theme', 'dark'))
  await page.goto('/tools')
  await page.getByRole('button', { name: '提交工具' }).click()
  const tags = page.locator('.suggestions button')
  await expect(tags).toHaveText(suggestedTags)
  const layout = () =>
    tags.evaluateAll((items) =>
      items.map((el) => {
        const { offsetLeft, offsetTop, offsetHeight } = el as HTMLButtonElement
        return [offsetLeft, offsetTop, offsetHeight]
      }),
    )
  const before = await layout()
  expect(before[3][1]).toBe(before[0][1])
  if (page.viewportSize()!.width >= 375) expect(before[5][1]).toBe(before[0][1])
  expect(before.every(([, , height]) => height === 28)).toBe(true)
  const tag = tags.nth(1)
  const resting = await tag.evaluate((el) => getComputedStyle(el).backgroundColor)
  await tag.click()
  await page.mouse.move(0, 0)
  await expect(tag).toHaveAttribute('aria-pressed', 'true')
  await expect(tag.locator('svg')).toHaveCount(0)
  await expect(tag).not.toHaveCSS('background-color', resting)
  await expect(page.getByPlaceholder('多个标签用逗号分隔')).toHaveValue('免登录')
  expect(await layout()).toEqual(before)
  await page.screenshot({ path: info.outputPath('tool-tags.png'), animations: 'disabled' })
  await tag.click()
  await page.mouse.move(0, 0)
  await expect(tag).toHaveAttribute('aria-pressed', 'false')
  await expect(tag).toHaveCSS('background-color', resting)
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual([])
})
test('配置了反馈地址时从工具详情纠错，不自动发出消息', async ({ page, calls }) => {
  await page.route('**/api/config/public', (r) =>
    r.fulfill({ json: { ...config, site: { ...config.site, feedbackTarget: 'help@example.test' } } }),
  )
  await page.goto('/tools')
  await page.getByRole('button', { name: '查看工具详情 样例工具' }).click()
  const dialog = page.getByRole('dialog', { name: '工具详情' })
  const link = dialog.getByRole('link', { name: '反馈链接失效或信息有误' })
  await expect(link).toHaveAttribute('href', 'mailto:help@example.test')
  await expect(link).toBeInViewport({ ratio: 0.99 })
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual([])
})
test('游客筛选与扫码收藏，个人中心取消，重复投稿留在原表单', async ({ page, calls }, info) => {
  await page.goto('/tools')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(button('收藏工具')).toBeVisible()
  if ([375, 1440].includes(page.viewportSize()!.width))
    await page.screenshot({ path: info.outputPath('tools.png') })
  const details = button('查看工具详情 样例工具')
  await details.click()
  const preview = page.getByRole('dialog', { name: '工具详情' })
  await expect(preview.getByRole('link')).toHaveAttribute('href', 'https://example.org/tool')
  await expect(preview).toContainText('读者')
  await page.keyboard.press('Escape')
  await expect(preview).toBeHidden()
  await expect(details).toBeFocused()
  await button('设计').click()
  await page.getByLabel('搜索工具').fill('样例')
  await page.getByLabel('搜索工具').press('Enter')
  await expect(page.getByLabel('搜索工具')).not.toBeFocused()
  await expect(page.locator('.filter-row .toggle:visible')).toHaveCount(0)
  await toggleToolTag(page, '设计')
  await expect(page.locator('.catalog-empty')).toContainText('样例')
  await button('清空搜索和筛选').click()
  await expect(page.getByLabel('搜索工具')).toHaveValue('')
  await button('收藏工具').click()
  await selectScan(page)
  await expect(button('取消收藏')).toBeVisible()
  await page.getByRole('navigation').getByText('个人中心').click()
  await button('我的收藏（工具）').click()
  const card = page.locator('article').filter({ hasText: '样例工具' })
  const remove = card.getByRole('button', { name: '取消收藏' })
  await remove.click()
  await expect(card).toHaveCount(0)
  await expect(button('撤销')).toBeVisible()
  const undo = (await page.locator('.undo-favorite').boundingBox())!
  if (page.viewportSize()!.width <= 720) {
    const bottom = (await page.locator('#bottom').boundingBox())!
    expect(undo.y + undo.height).toBeLessThanOrEqual(bottom.y)
    expect(bottom.y - undo.y - undo.height).toBeLessThan(40)
  } else expect(undo.y).toBeLessThan(100)
  await button('撤销').click()
  await expect(card).toBeVisible()
  await remove.click()
  await expect(card).toHaveCount(0)
  await page.getByRole('navigation').getByText('工具库').click()
  await expect(button('收藏工具')).toBeVisible()
  await button('提交工具').click()
  const dialog = page.getByRole('dialog')
  const close = dialog.getByRole('button', { name: '关闭', exact: true })
  await expect(close.locator('svg')).toBeVisible()
  await expect(close).toHaveText('')
  await close.click()
  await expect(dialog).toBeHidden()
  await button('提交工具').click()
  await dialog.getByLabel('工具名称').focus()
  await dialog.getByLabel('工具网址').focus()
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await button('提交审核').click()
  await expect(dialog.getByRole('alert')).toHaveCount(4)
  await expect(dialog.locator('.required-label')).toHaveCount(4)
  await expect(dialog).not.toContainText('选填')
  await page
    .locator('dialog.entry-dialog[open]')
    .screenshot({ path: info.outputPath('errors.png'), animations: 'disabled' })
  await expect(dialog.getByLabel('工具名称')).toBeFocused()
  const nameBox = dialog.locator('.el-input__wrapper').first()
  const errorColor = await dialog
    .getByRole('alert')
    .first()
    .evaluate((el) => getComputedStyle(el).color)
  const border = () => nameBox.evaluate((el) => getComputedStyle(el).boxShadow)
  await expect.poll(border).toContain(errorColor)
  await dialog.getByLabel('工具名称').fill('样例工具')
  await expect(dialog.getByRole('alert')).toHaveCount(3)
  await expect.poll(border).not.toContain(errorColor)
  await dialog.getByRole('button', { name: '取消', exact: true }).click()
  await expect(button('继续编辑')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('.app-confirm')).toHaveCount(0)
  await expect(dialog.getByLabel('工具名称')).toHaveValue('样例工具')
  const url = dialog.getByLabel('工具网址')
  await url.fill('https://example.org/tool')
  await expect(dialog.locator('.app-select')).toContainText('选择分类')
  await dialog.locator('.app-select').click()
  await expect(dialog.locator('.el-popper.app-picker:visible')).toBeVisible()
  await page.screenshot({ path: info.outputPath('categories.png'), animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  await choose(page, '分类', 'design')
  await dialog.getByLabel('简介').fill('编辑')
  await dialog.getByRole('button', { name: '开源', exact: true }).click()
  expect(calls.filter((x) => x === 'POST /tools')).toHaveLength(0)
  await button('提交审核').click()
  await expect(dialog.getByRole('alert')).toContainText('请勿重复提交')
  await expect(url).toBeFocused()
  await expect(dialog.getByLabel('标签')).toHaveValue('开源')
  await url.fill('https://example.org/another')
  await button('提交审核').click()
  await expect(page.locator('.submission')).toContainText('待审核')
  expect(calls.filter((x) => x === 'POST /tools')).toHaveLength(2)
})
test('关于弹窗公开公告与消息正文一致，查看公告不发已读', async ({ page, calls }) => {
  await page.goto('/tools')
  await page.getByText('关于我们').click()
  await page.locator('dialog[open] summary').click()
  await expect(page.getByText('消息正文')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '消息' }).click()
  await page.locator('.inbox summary').click()
  await expect(page.locator('.inbox p')).toHaveText('消息正文')
  expect(calls.filter((x) => x === 'GET /notices')).toHaveLength(2)
  expect(calls.some((x) => x.startsWith('PUT'))).toBe(false)
})

test('关于弹窗的公告单行对齐，展开时显示完整标题和时间', async ({ page, calls }) => {
  const title = '工具库更新，欢迎分享你常用的工具和网站'.repeat(3)
  await page.route('**/api/notices', (route) =>
    route.fulfill({
      json: {
        items: [
          { id: 'a', title, body: '更新说明', publishedAt: '2026-12-27T12:20:00Z' },
          { id: 'b', title: '帮助中心', body: '常见问题' },
        ],
      },
    }),
  )
  await page.goto('/tools')
  await page.getByRole('button', { name: '关于我们' }).click()
  const rows = page.locator('dialog[open] summary')
  await expect(rows).toHaveCount(2)
  const first = rows.first()
  const heading = first.locator('.note-title')
  await expect(first.locator('time')).toHaveText('2026/12/27')
  await expect(heading).toHaveCSS('text-overflow', 'ellipsis')
  const centers = await first.locator('.note-title, time, svg').evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect()
      return rect.top + rect.height / 2
    }),
  )
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(1)
  expect((await rows.last().boundingBox())!.height).toBe((await first.boundingBox())!.height)
  await first.press('Enter')
  await expect(first.locator('time')).toContainText('20:20')
  await expect(heading).toHaveText(title)
  expect(await heading.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true)
  await rows.last().click()
  await expect(page.getByText('更新说明', { exact: true })).toBeHidden()
  await expect(page.locator('dialog[open] details[open] p')).toHaveText('常见问题')
  expect(calls.some((x) => x.startsWith('PUT'))).toBe(false)
})

test('手机分类和标签单行横滑，底部面板关闭后保留选中项和导航位置', async ({ page, calls }) => {
  await page.route('**/api/config/public', (route) =>
    route.fulfill({
      json: {
        site: { siteName: '盘觅', hotKeywords: [], qrCodes: [] },
        panTypes: [],
        points: {},
        tools: {
          categories: Array.from({ length: 9 }, (_, i) => ({ code: 'cat' + i, label: '设计工具' + i })),
          suggestedTags: ['免费', '开源', '免登录', '浏览器插件', '国内可用', 'AI 驱动'],
          githubBoards: [],
        },
      },
    }),
  )
  await page.setViewportSize({ width: 375, height: 740 })
  await page.goto('/tools')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const categories = page.locator('.category-list')
  expect(
    await categories.evaluate(
      (el) => el.scrollWidth > el.clientWidth && el.scrollHeight === el.clientHeight,
    ),
  ).toBeTruthy()
  await expect(page.locator('.tags')).toHaveCount(0)
  await expect(button('展开标签')).toBeHidden()
  const sheet = page.getByRole('dialog', { name: '选择分类' })
  const beforeOpen = await page.locator('.result-bar').boundingBox()
  await button('展开分类').click()
  await expect(sheet).toBeVisible()
  expect(await page.locator('.result-bar').boundingBox()).toEqual(beforeOpen)
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await button('展开分类').click()
  await page.mouse.click(30, 20)
  await expect(sheet).toBeHidden()
  await button('展开分类').click()
  await sheet.getByRole('button', { name: '设计工具8' }).click()
  await expect(sheet).toBeHidden()
  await expect(button('展开分类')).toHaveAttribute('aria-expanded', 'false')
  await expect(button('设计工具8')).toHaveAttribute('aria-pressed', 'true')
  await expect(button('设计工具8')).toBeInViewport()
  await toggleToolTag(page, 'AI 驱动')
  await toggleToolTag(page, '免费')
  await expect(page.locator('.active-options button')).toHaveCount(2)
  await page.locator('.active-options button').first().click()
  await page.locator('.active-options button').first().click()
  await expect(page.locator('.active-options button')).toHaveCount(0)
  // 721–980px 使用横向标签栏，手机使用筛选面板。
  await page.setViewportSize({ width: 760, height: 740 })
  await expect(page.locator('.tags')).toBeVisible()
  await page.locator('.tags').evaluate((el) => (el.scrollLeft = el.scrollWidth))
  await button('# AI 驱动').click()
  await expect(button('# AI 驱动')).toBeInViewport({ ratio: 1 })
  const tags = page.locator('.tags')
  await tags.evaluate((el) => (el.scrollLeft = 0))
  const selected = button('# 免费')
  const box = await selected.boundingBox()
  await selected.click()
  await expect(tags.locator('[aria-pressed=true]')).toHaveCount(2)
  await expect(selected.locator('svg')).toHaveCount(0)
  await expect(selected.locator('span')).toHaveText('#免费')
  await expect(selected.locator('span')).toHaveCSS('height', '28px')
  expect(await selected.boundingBox()).toEqual(box)
  expect(
    await tags.evaluate((el) => el.scrollHeight === el.clientHeight && el.clientHeight === 44),
  ).toBeTruthy()
  await button('# 免费').click()
  await expect(tags.locator('[aria-pressed=true]')).toHaveCount(1)
  expect(await tags.evaluate((el) => el.scrollLeft)).toBe(0)
  await tags.evaluate((el) => (el.scrollLeft = el.scrollWidth))
  await button('# AI 驱动').click()
  await expect(page.locator('.tags [aria-pressed=true]')).toHaveCount(0)
  await expect(button('设计工具8')).toHaveAttribute('aria-pressed', 'true')
  await button('展开分类').click()
  await expect(sheet.getByRole('button', { name: '设计工具8' })).toBeFocused()
  await page.setViewportSize({ width: 1440, height: 740 })
  await expect(sheet).toBeHidden()
  await expect(page.locator('.filter-row .toggle:visible')).toHaveCount(0)
  const nav = page.locator('.topbar nav')
  const before = await nav.boundingBox()
  await page.evaluate(() => (document.body.style.minHeight = '200vh'))
  expect(await nav.boundingBox()).toEqual(before)
  expect(calls).toContain('GET /tools')
})

test('短屏投稿保留重复网址提示，网络错误和重试按钮同时可见', async ({ page, calls }, info) => {
  const width = page.viewportSize()!.width
  await page.setViewportSize({ width, height: width <= 390 ? 568 : 650 })
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'test-reader', nickname: '读者', role: 'user' } }),
  )
  await page.goto('/tools')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('提交工具').click()
  const dialog = page.locator('dialog.tool-editor')
  const name = dialog.getByLabel('工具名称')
  if (width > 768) await expect(name).toBeFocused()
  if (width <= 720) {
    const buttons = dialog.locator('.buttonrow > button')
    await expect(buttons).toHaveCount(2)
    const [cancel, submit] = await buttons.evaluateAll((items) =>
      items.map((el) => el.getBoundingClientRect()),
    )
    expect(cancel.width).toBe(submit.width)
    expect(cancel.top).toBe(submit.top)
    expect(submit.left - cancel.right).toBe(8)
    expect(Math.min(cancel.height, submit.height)).toBeGreaterThanOrEqual(44)
  }
  await name.fill('画板')
  await choose(page, '分类', 'design')
  const url = dialog.getByLabel('工具网址')
  await url.fill('https://example.org/tool')
  await dialog.getByLabel('简介').fill('在线画板')
  await button('提交审核').click()
  const error = dialog.getByRole('alert')
  await expect(error).toContainText('请勿重复提交')
  await dialog.getByLabel('简介').fill('修改简介后仍然显示网址错误')
  await expect(error).toContainText('请勿重复提交')
  await expect(button('提交审核')).toBeDisabled()
  await url.fill('https://example.org/board')
  await expect(error).toHaveCount(0)
  await page.route(
    '**/api/tools',
    (r) => r.fulfill({ status: 503, json: { message: '服务繁忙，请重试' } }),
    { times: 1 },
  )
  await button('提交审核').click()
  await expect(error).toContainText('服务繁忙')
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await expect(error).toBeInViewport({ ratio: 0.99 })
    await expect(button('提交审核')).toBeInViewport({ ratio: 0.99 })
    await page.screenshot({
      path: info.outputPath('retry-' + colorScheme + '.png'),
      animations: 'disabled',
    })
  }
  await button('提交审核').click()
  await expect(page.locator('.submission')).toContainText('待审核')
  expect(calls.filter((x) => x === 'POST /tools')).toHaveLength(2)
})

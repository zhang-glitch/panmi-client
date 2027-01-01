import { test, expect, config } from '../fixtures/portal'
test('长列表与我的投稿', async ({ page, viewport }, info) => {
  const width = viewport!.width
  if (width < 500) await page.setViewportSize({ width, height: width === 320 ? 600 : 730 })
  const user = { id: 'author', role: 'admin', nickname: '小林' }
  const t = {
    category: 'design',
    url: 'https://example.com/tool',
    description: '图片压缩、裁剪、格式转换，一站完成。可批量处理大图，导出 WebP 格式。',
    tags: ['部分免费', '无需注册', '开源', '图像'],
  }
  const items = Array.from({ length: 20 }, (_, i) => ({
    ...t,
    name: [
      '在线图片压缩与转换助手 · 多格式批量处理和图片质量对比',
      'AI 图像增强',
      '配色小助手',
      '全能截图工具',
    ][i % 4],
    description: i === 1 ? '一键增强图片。' : t.description,
    submittedBy: user.id,
    submitterName: user.nickname,
    isFavorite: i % 3 === 0,
    id: String(i),
  }))
  const mine = items.slice(0, 3).map((item, i) => ({
    id: item.id,
    approved: item,
    revision: 2,
    visible: i !== 2,
    hiddenReason: i === 2 ? '链接失效，请更新网址' : '',
    status: ['pending', 'rejected', 'approved'][i],
    reason: i === 1 ? '请补充使用条件和实际用途' : '',
    createdAt: '2026-12-24T00:00:00Z',
    candidate: i === 2 ? undefined : { ...item, name: item.name + '（新版）' },
  }))
  await page.route('**/api/config/public', (r) =>
    r.fulfill({
      json: {
        ...config,
        tools: {
          ...config.tools,
          categories: [
            { code: 'design', label: '设计工具' },
            { code: 'ai', label: '人工智能' },
            { code: 'dev', label: '开发工具' },
            { code: 'other', label: '其他' },
          ],
          suggestedTags: ['免费', '开源', '设计', '无需注册', '图像处理'],
        },
      },
    }),
  )
  await page.route('**/api/me', (r) => r.fulfill({ json: user }))
  await page.route('**/api/messages/unread-count', (r) => r.fulfill({ json: { count: 0 } }))
  await page.route('**/api/tools?*', (r) => r.fulfill({ json: { items, total: 20 } }))
  await page.route('**/api/tools/mine*', (r) => r.fulfill({ json: { items: mine } }))
  await page.route('**/api/tools/favorites', (r) => r.fulfill({ json: { items: items.slice(0, 2) } }))
  const shot = async (name: string) => {
    await page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' })
  }
  await page.goto('/tools')
  await expect(page.locator('.tool-card')).toHaveCount(20)
  await expect(page.locator('.tool-card p').first()).toBeVisible()
  const checkTitles = async () => {
    const titles = page.locator('.tool-card .tool-name')
    const long = titles.first()
    await expect(long).toHaveCSS('white-space', 'nowrap')
    await expect(long).toHaveCSS('text-overflow', 'ellipsis')
    await expect(page.locator('.tool-card .tool-name').first()).toHaveAttribute('title', items[0].name)
    expect(await long.evaluate((el) => el.scrollWidth > el.clientWidth && el.clientWidth > 0)).toBe(true)
    const heights = await titles.evaluateAll((els) =>
      els.slice(0, 2).map((el) => [el.clientHeight, el.closest('article')!.clientHeight]),
    )
    expect(heights[0][0]).toBe(heights[1][0])
    if (width <= 720) expect(heights[0][1]).toBeGreaterThan(heights[1][1])
    else expect(heights[0][1]).toBe(heights[1][1])
  }
  await checkTitles()
  await shot('main')
  await expect(page.locator('.el-dropdown-menu__item')).toHaveCount(0)
  if (width > 720) {
    expect(
      await page
        .locator('.tool-card')
        .first()
        .evaluate((el) => el.clientWidth),
    ).toBeGreaterThanOrEqual(310)
    for (const selector of ['.tool-icon', '.tool-card p', '.tool-meta']) {
      const tops = await page
        .locator(selector)
        .evaluateAll((els) => els.slice(0, 2).map((el) => el.getBoundingClientRect().top))
      expect(Math.abs(tops[0] - tops[1])).toBeLessThan(1)
    }
  }
  const tagCount = page.locator('.tag-count').first()
  expect(
    await tagCount.evaluate((el) => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1),
  ).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: '我的投稿', exact: true }).click()
  await expect(page.locator('.submission')).toHaveCount(3)
  const pending = page.locator('.submission').first().locator('.status')
  await expect(pending).toHaveText('新版待审核')
  await expect(pending).toHaveAttribute('title', /仍展示上次发布的版本/)
  await expect(page.locator('.submission').nth(1).locator('.status')).toHaveText('新版已退回')
  await expect(page.locator('.submission').first().locator('.reason-trigger')).toHaveCount(0)
  if (width <= 720) {
    const actions = page.locator('.submission-actions').first()
    await expect(actions.getByRole('button')).toHaveText(['编辑', '删除'])
    const tops = await actions
      .locator('button')
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().top))
    expect(tops[0]).toBe(tops[1])
  }
  await shot('mine')
  const reason = page.locator('.reason-panel')
  const rows = page.locator('.submission')
  const layout = () =>
    rows.evaluateAll((els) => els.map((el) => [el.getBoundingClientRect().top, el.clientHeight]))
  const toggle = rows.nth(1).locator('.reason-trigger')
  await toggle.scrollIntoViewIfNeeded()
  const before = await layout()
  expect(new Set(before.map(([, height]) => height)).size).toBe(1)
  await expect(toggle.locator('.status')).toHaveCSS('text-decoration-line', 'none')
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(reason).toBeVisible()
  await expect(toggle.locator('.status')).toHaveCSS('text-decoration-line', 'none')
  const close = reason.getByRole('button', { name: '关闭' })
  const heading = reason.locator('h3, .el-popover__title')
  await expect(heading).toHaveText('退回原因')
  if (width <= 720) {
    await expect(reason.locator('h2')).toHaveText('AI 图像增强（新版）')
    await expect(reason.locator('h2')).toHaveCSS('overflow-y', 'visible')
    await expect(close).toHaveText('')
    await expect(close.locator('svg')).toBeVisible()
    await expect(page.locator('dialog.reason-panel[open]')).toBeVisible()
    const hit = (await close.boundingBox())!
    expect(Math.min(hit.width, hit.height)).toBeGreaterThanOrEqual(44)
  }
  await expect(reason.locator('p')).toHaveText('请补充使用条件和实际用途')
  await expect(reason).toContainText('仍展示上次发布的版本')
  await expect(reason).toBeInViewport({ ratio: 1 })
  expect(await layout()).toEqual(before)
  const box = (await reason.boundingBox())!
  if (width <= 720) {
    expect(Math.abs(box.y + box.height - page.viewportSize()!.height)).toBeLessThan(1)
  } else {
    await expect(close).toHaveCount(0)
    await expect(reason).toHaveClass(/el-popover/)
    await expect(reason.locator('.el-popper__arrow')).toBeVisible()
    const anchor = (await toggle.boundingBox())!
    expect(Math.abs(box.x + box.width / 2 - anchor.x - anchor.width / 2)).toBeLessThan(2)
  }
  await shot('rejected')
  await page.keyboard.press('Escape')
  await expect(reason).toHaveCount(0)
  await expect(toggle).toBeFocused()
  expect(await layout()).toEqual(before)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await rows.last().locator('.reason-trigger').click()
  await expect(heading).toHaveText('隐藏原因')
  await expect(reason.locator('p')).toHaveText('链接失效，请更新网址')
  await shot('hidden-dark')
  if (width > 720) {
    await toggle.click()
    await expect(heading).toHaveText('退回原因')
    await expect(rows.last().locator('.reason-trigger')).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    await expect(reason).toHaveCount(0)
    await toggle.click()
  }
  if (width === 375) {
    // 面板未关闭时旋转设备，跨过断点后仍展示同一记录。
    for (const w of [721, 720, 375]) {
      await page.setViewportSize({ width: w, height: 730 })
      const panelWidth = w > 720 ? 330 : await page.evaluate(() => document.body.clientWidth)
      await expect(close).toHaveCount(w > 720 ? 0 : 1)
      await expect(heading).toHaveText('隐藏原因')
      if (w <= 720) await expect(reason.locator('h2')).toHaveText('配色小助手')
      await expect(reason).toHaveCSS('width', panelWidth + 'px')
      await expect(reason).toBeInViewport({ ratio: 1 })
      await expect(reason.locator('p')).toHaveText('链接失效，请更新网址')
    }
  }
  await page.mouse.click(3, 3)
  await expect(reason).toHaveCount(0)
  await page.emulateMedia({ colorScheme: 'light' })
  if (width > 720) {
    for (const selector of ['.submission-category', 'time', '.status', '.submission-actions']) {
      const lefts = await page
        .locator('.submission ' + selector)
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().left))
      expect(Math.max(...lefts) - Math.min(...lefts)).toBeLessThan(1)
    }
  }
  await page.locator('.remove-submission').last().click()
  const confirm = page.locator('.app-confirm')
  await expect(confirm).toContainText('配色小助手')
  await expect(confirm).toBeInViewport({ ratio: 1 })
  await confirm.getByRole('button', { name: '取消' }).click()
  await expect(confirm).toBeHidden()
  await expect(page.locator('.submission')).toHaveCount(3)
  await page.getByRole('button', { name: '我的收藏', exact: true }).click()
  await expect(page.locator('.tool-card')).toHaveCount(2)
  await checkTitles()
  await shot('saved')
  await page.getByRole('button', { name: '全部工具', exact: true }).click()
  await page.locator('.tool-card').nth(15).locator('.tag-list button').first().click()
  await expect(page.locator('.result-bar')).toContainText('清空筛选')
  await shot('tag')
  await expect(page.locator('.result-bar')).toBeInViewport({ ratio: 1 })
  const selected = width <= 720 ? '.active-options button' : '.tags [aria-pressed=true]'
  await expect(page.locator(selected)).toContainText('部分免费')
})

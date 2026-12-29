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
    await expect(page.locator('.tool-card h3 a').first()).toHaveAttribute('title', items[0].name)
    expect(await long.evaluate((el) => el.scrollWidth > el.clientWidth && el.clientWidth > 0)).toBe(true)
    const heights = await titles.evaluateAll((els) =>
      els.slice(0, 2).map((el) => [el.clientHeight, el.closest('article')!.clientHeight]),
    )
    expect(heights[0]).toEqual(heights[1])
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
  await expect(page.locator('.submission').last()).toContainText('隐藏原因')
  await shot('mine')
  const reason = page.locator('.submission').last().locator('.reason')
  await expect(reason.locator('p')).toBeHidden()
  await reason.locator('summary').click()
  await expect(reason.locator('p')).toHaveText('链接失效，请更新网址')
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
  await expect(page.locator('.tags [aria-pressed=true]')).toContainText('部分免费')
})

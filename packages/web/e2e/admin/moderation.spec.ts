import { choose } from '../fixtures/fields'
import type { Page, TestInfo } from '@playwright/test'
import { test, expect } from '../fixtures/portal'
import { toolConfig } from '../../tests/fixtures/admin'
import {
  reviewItem,
  online,
  candidate,
  report,
  inspected,
  closed,
  stats,
  quality,
} from '../../tests/fixtures/moderation'

async function prepare(page: Page) {
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 'admin', nickname: '测试', role: 'admin' } }),
  )
}
async function capture(page: Page, info: TestInfo, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (![320, 375, 1440].includes(page.viewportSize()!.width)) return
  await page.evaluate(() => window.scrollTo(0, 0))
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
    await page.screenshot({
      path: info.outputPath(name + (colorScheme === 'dark' ? '-dark' : '') + '.png'),
      animations: 'disabled',
    })
  }
}
test('从工具库核对两版，编辑判重定位，并发审核刷新后再确认', async ({ page, calls }, info) => {
  await prepare(page)
  const item = {
    ...reviewItem,
    approved: { ...online, category: 'design' },
    candidate: { ...candidate, category: 'design' },
  }
  let revision = 7,
    approved = false
  await page.route('**/api/admin/config/tool_config', (r) =>
    r.fulfill({ json: toolConfig, headers: { ETag: '"1"' } }),
  )
  await page.route('**/api/admin/tools', (r) =>
    r.fulfill({
      json: {
        pendingCount: approved ? 0 : 1,
        items: approved
          ? []
          : [
              { ...item, revision },
              {
                ...item,
                id: 'two',
                candidate: undefined,
                visible: false,
                status: 'approved',
                hiddenReason: '暂时下线',
              },
              { ...item, id: 'new', approved: undefined, visible: false },
            ],
      },
    }),
  )
  await page.route('**/api/tools/tool', (r) =>
    r.fulfill({ status: 409, json: { code: 'TOOL_DUPLICATE', message: '网址已被收录' } }),
  )
  await page.route('**/api/admin/tools/tool/review', (r) => {
    expect(r.request().postDataJSON()).toEqual({ decision: 'approve', revision })
    if (revision === 7) {
      revision++
      return r.fulfill({ status: 409, json: { code: 'VERSION_CONFLICT', message: '稿件已更新' } })
    }
    approved = true
    return r.fulfill({
      json: { ...item, revision: 9, status: 'approved', approved: item.candidate, candidate: undefined },
    })
  })
  await page.goto('/admin/tools')
  await page.getByRole('link', { name: /工具管理/ }).click()
  const first = page.locator('.admin-entry').first()
  await expect(first).toContainText(candidate.url)
  await expect(page.locator('.review-toolbar .source-segments span')).toHaveText('1')
  const actions = first.locator('.moderation-actions')
  const phone = page.viewportSize()!.width <= 720
  const narrow = page.viewportSize()!.width < 375
  const more = actions.getByRole('button', { name: '更多' })
  await expect(actions.getByRole('button')).toHaveText(
    narrow ? ['编辑已发布版', '拒绝', '通过', '更多'] : ['编辑已发布版', '拒绝', '通过', '隐藏', '删除'],
  )
  await expect(actions.locator('svg')).toHaveCount(0)
  expect(await actions.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  const rows = await actions
    .getByRole('button')
    .evaluateAll((buttons) => buttons.map((el) => el.getBoundingClientRect().top))
  expect(new Set(rows).size).toBe(1)
  if (narrow) {
    await more.focus()
    const before = await first.boundingBox()
    await more.press('Enter')
    const sheet = page.getByRole('dialog', { name: '更多操作' })
    await expect(sheet.locator('.publication-actions button')).toHaveText(['隐藏', '删除'])
    expect(await first.boundingBox()).toEqual(before)
    await page.keyboard.press('Escape')
    await expect(more).toBeFocused()
  }
  const pending = page.locator('.review-entry').last().locator('.moderation-actions button')
  await expect(pending).toHaveText(['编辑', '拒绝', '通过', '删除'])
  if (phone) {
    const offsets = await page.locator('.review-entry').evaluateAll((entries) =>
      entries.map((entry) => {
        const center = (selector: string) => {
          const rect = entry.querySelector(selector)!.getBoundingClientRect()
          return rect.top + rect.height / 2
        }
        return Math.abs(center('.record-title') - center('.review-state'))
      }),
    )
    for (const offset of offsets) expect(offset).toBeLessThan(1)
    const styles = await pending.evaluateAll((nodes) =>
      nodes.map((el) => {
        const { backgroundColor, borderWidth, boxShadow, fontSize, fontWeight, lineHeight } =
          getComputedStyle(el)
        return {
          backgroundColor,
          borderWidth,
          boxShadow,
          fontSize,
          fontWeight,
          lineHeight,
          height: el.getBoundingClientRect().height,
        }
      }),
    )
    expect(styles[0].height).toBeGreaterThanOrEqual(44)
    expect(styles[0]).toMatchObject({
      backgroundColor: 'rgba(0, 0, 0, 0)',
      borderWidth: '0px',
      boxShadow: 'none',
      fontSize: '13px',
    })
    for (const style of styles) expect(style).toEqual(styles[0])
  }
  const tops = await pending.evaluateAll((buttons) =>
    buttons.map((el) => el.getBoundingClientRect().top),
  )
  expect(new Set(tops).size).toBe(1)
  await capture(page, info, 'review')
  const hidden = page.locator('.review-entry').nth(1)
  const height = await hidden.evaluate((el) => el.clientHeight)
  await hidden.locator('.reason-trigger').click()
  const panel = page.locator('.reason-panel')
  await expect(panel).toContainText('暂时下线')
  await expect(panel).toBeInViewport({ ratio: 1 })
  expect(await hidden.evaluate((el) => el.clientHeight)).toBe(height)
  await expect(panel.locator('h3, .el-popover__title')).toHaveText('隐藏原因')
  if (page.viewportSize()!.width <= 720) await panel.getByRole('button', { name: '关闭' }).click()
  else await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  const search = page.getByRole('searchbox', { name: '工具名称或网址' })
  const submit = page.getByRole('button', { name: '查询', exact: true })
  // 输入框要容得下完整提示，避免桌面网格按下拉框的宽度压缩搜索栏。
  const inputBox = (await search.boundingBox())!
  const submitBox = (await submit.boundingBox())!
  expect(inputBox.width).toBeGreaterThanOrEqual(160)
  // Element Plus 内层输入区和查询按钮高度不同，比较纵向中心。
  expect(Math.abs(inputBox.y + inputBox.height / 2 - (submitBox.y + submitBox.height / 2))).toBeLessThan(
    1,
  )
  if (narrow) await more.click()
  await first.getByRole('button', { name: '删除' }).click()
  await expect(page.getByRole('dialog')).toContainText('删除')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await first.getByText('编辑已发布版', { exact: true }).click()
  const dialog = page.getByRole('dialog')
  const url = dialog.getByLabel('工具网址')
  await expect(url).toHaveValue(online.url)
  await url.fill('https://example.test/dup')
  await dialog.getByText('保存修改').click()
  await expect(url).toBeFocused()
  await expect(dialog).toContainText('网址已被收录')
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  await page.locator('.app-confirm .el-button--primary').click()
  await first.getByText('通过', { exact: true }).click()
  await expect(dialog).toContainText(online.url)
  await expect(dialog).toContainText(candidate.url)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await dialog.getByText('确认通过').click()
  await expect(dialog).toContainText('稿件已更新')
  await dialog.getByText('放弃本次输入并刷新列表').click()
  await first.getByText('通过', { exact: true }).click()
  await expect(dialog).toContainText('版本 8')
  await dialog.getByText('确认通过').click()
  await expect(page.getByText('通过成功')).toBeVisible()
  await expect(first).toHaveCount(0)
  expect(calls).toContain('GET /config/public')
})
test('查看统计与举报，手动核验，结案后移除核验入口', async ({ page, calls }, info) => {
  await prepare(page)
  let inspections = 0,
    resolved = false
  await page.route('**/api/admin/stats', (r) => r.fulfill({ json: stats }))
  await page.route('**/api/admin/reports', (r) =>
    r.fulfill({
      json: {
        items: [resolved ? { ...report, status: 'resolved', result: '隐藏资源' } : report, closed],
      },
    }),
  )
  await page.route('**/api/admin/reports/r', (r) => {
    inspections++
    return r.fulfill({ json: inspected })
  })
  await page.route('**/api/admin/reports/r/resolve', (r) => {
    expect(r.request().postDataJSON()).toEqual({ action: 'hide', reason: '核验失败' })
    resolved = true
    return r.fulfill({ json: { ...report, status: 'resolved', result: '隐藏资源' } })
  })
  await page.goto('/admin/stats')
  await expect(page.getByText('91.7%')).toBeVisible()
  await expect(page.getByText('暂无数据')).toBeVisible()
  await capture(page, info, 'stats')
  await page.getByText(/每日明细/).click()
  await expect(page.locator('tbody tr')).toHaveCount(7)
  await page.getByRole('link', { name: /举报处理/ }).click()
  await expect(page.getByText(report.title)).toBeVisible()
  await capture(page, info, 'reports')
  await page.getByRole('button', { name: '处理', exact: true }).click()
  expect(inspections).toBe(0)
  const dialog = page.getByRole('dialog')
  await dialog.getByText('查看链接').press('Enter')
  await expect(dialog).toContainText(inspected.extractionCode)
  await choose(page, '处理方式', 'hide')
  await expect(dialog.getByText('确认隐藏资源')).toBeDisabled()
  await dialog.getByLabel('处理理由').fill('核验失败')
  await dialog.getByText('确认隐藏资源').click()
  await expect(page.getByText('处理结果 · 隐藏资源')).toBeVisible()
  await expect(page.getByText(inspected.url)).toHaveCount(0)
  await expect(page.getByRole('button', { name: '处理', exact: true })).toHaveCount(0)
  expect(inspections).toBe(1)
  expect(calls.some((x) => x.includes('unlock'))).toBe(false)
})

test('管理员按配置和日期核对来源超时与聚合耗时', async ({ page, calls }, info) => {
  await prepare(page)
  await page.route('**/api/admin/stats', (r) => r.fulfill({ json: { ...stats, quality } }))
  await page.goto('/admin/stats')
  const panel = page.getByRole('region', { name: '搜索质量' })
  await expect(panel).toContainText('17.5%')
  await choose(page, '配置版本', '4')
  await choose(page, '统计日期', '2026-12-16')
  await expect(panel).toContainText('20%')
  await expect(panel).toContainText('30%')
  await expect(panel).toContainText('超时 7 次')
  const types = panel.getByRole('group', { name: '来源类型' })
  await types.getByRole('button', { name: /插件/ }).click()
  await expect(panel.locator('.health')).toHaveCount(1)
  await expect(panel.locator('.health')).toContainText('公开索引')
  await types.getByRole('button', { name: /频道/ }).click()
  await expect(panel.locator('.health')).toContainText('备用来源')
  await panel.getByLabel('搜索来源名称').fill('公开')
  await expect(panel.getByText(/没有匹配的来源/)).toBeVisible()
  await panel.getByRole('button', { name: /异常来源/ }).click()
  await expect(panel.locator('.health')).toHaveCount(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  // 先在正常视口核对最后一项可滚动到导航条上方，再扩展截图高度，防止固定导航遮住中段。
  const last = panel.locator('.legend > div').last()
  await last.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  expect(
    await last.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return el.contains(
        document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2),
      )
    }),
  ).toBe(true)
  if ([375, 1440].includes(page.viewportSize()!.width)) {
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 1600 })
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
      await panel.screenshot({
        path: info.outputPath('quality-' + colorScheme + '.png'),
        animations: 'disabled',
      })
    }
  }
  await choose(page, '配置版本', '3')
  expect(calls.some((c) => c.startsWith('POST /search'))).toBe(false)
})

test('统计周期联动趋势、每日明细和关键词，历史记录可跨越九十天', async ({ page, calls }, info) => {
  await prepare(page)
  await page.route('**/api/admin/stats*', (r) => {
    const range = new URL(r.request().url()).searchParams.get('range')
    const n = range === 'all' ? 105 : Number(range || 7)
    const days = Array.from({ length: n }, (_, i) => ({
      date: new Date(Date.UTC(2026, 11, 17 - n + i)).toISOString().slice(0, 10),
      searches: stats.days[i % 7].searches,
      unlocks: stats.days[i % 7].unlocks,
    }))
    return r.fulfill({
      json: {
        ...stats,
        days,
        quality,
        keywords: [...stats.keywords, { word: '教程与模板'.repeat(10), count: n }],
      },
    })
  })
  await page.goto('/admin/stats')
  await expect(page.locator('.plot')).toBeVisible()
  await capture(page, info, 'overview')
  await page.emulateMedia({ colorScheme: 'light' })
  for (const [name, n] of [
    ['近 30 天', 30],
    ['近 90 天', 90],
    ['全部历史', 105],
  ] as const) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.locator('.metric strong').last()).toHaveText(String(n))
    await expect(page.locator('tbody tr')).toHaveCount(0)
    await page.getByText(/每日明细/).click()
    await expect(page.locator('tbody tr')).toHaveCount(Math.min(n, 90))
    if (n > 90) {
      const details = page.locator('details')
      await details.getByRole('button', { name: '下一页' }).click()
      await expect(details.locator('tbody tr')).toHaveCount(n - 90)
      await details.getByRole('button', { name: '上一页' }).click()
    }
    await page.locator('.plot').hover()
    await expect(page.locator('.marker')).toContainText('搜索')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  expect(calls).toContain('GET /config/public')
})

test('管理员在工具管理直接发布，刷新列表后仅显示一个发布状态', async ({ page, calls }) => {
  await prepare(page)
  let published = false
  const writes: string[] = []
  await page.route('**/api/admin/tools', (r) =>
    r.fulfill({
      json: {
        pendingCount: 0,
        items: published
          ? [
              {
                ...reviewItem,
                approved: online,
                candidate: undefined,
                status: 'approved',
                visible: true,
              },
            ]
          : [],
      },
    }),
  )
  await page.route('**/api/tools', (r) => {
    writes.push(r.request().method())
    published = true
    return r.fulfill({
      json: { ...reviewItem, status: 'approved', visible: true, approved: online, candidate: undefined },
    })
  })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/admin/review')
  await page.getByRole('button', { name: '发布工具' }).click()
  const dialog = page.getByRole('dialog', { name: '发布工具' })
  await dialog.getByLabel('工具名称').fill(online.name)
  await choose(page, '分类', 'design')
  await dialog.getByLabel('工具网址').fill(online.url)
  await dialog.getByLabel('简介').fill(online.description)
  await dialog.getByRole('button', { name: '直接发布' }).click()
  await expect(page.locator('.review-state')).toHaveText('已发布')
  await expect(page.getByText('工具已发布')).toBeVisible()
  expect(calls).toContain('GET /config/public')
  expect(writes).toEqual(['POST'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('从个人中心直接发布后返回缓存的工具库即可查看', async ({ page, calls }) => {
  await prepare(page)
  const tool = { ...online, id: 'published', category: 'design' }
  const submission = {
    id: tool.id,
    status: 'approved',
    visible: true,
    approved: tool,
    createdAt: '2026-12-15T04:00:00Z',
    revision: 0,
  }
  let published = false
  await page.route('**/api/tools*', (r) => {
    if (r.request().method() === 'POST') {
      published = true
      return r.fulfill({ json: submission })
    }
    return published ? r.fulfill({ json: { items: [tool] } }) : r.fallback()
  })
  await page.route('**/api/tools/mine*', (r) => r.fulfill({ json: { items: [submission] } }))
  await page.goto('/tools')
  await expect(page.getByRole('link', { name: '样例工具' })).toBeVisible()
  const nav = page.getByRole('navigation')
  await nav.getByText('个人中心', { exact: true }).click()
  // 工具库也有同名按钮，等待个人中心的积分账户挂载后再发布。
  const account = page.getByRole('region', { name: '积分账户' })
  await account.getByRole('button', { name: '发布工具', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '发布工具' })
  await dialog.getByLabel('工具名称').fill(tool.name)
  await choose(page, '分类', 'design')
  await dialog.getByLabel('工具网址').fill(tool.url)
  await dialog.getByLabel('简介').fill(tool.description)
  await dialog.getByRole('button', { name: '直接发布' }).click()
  await expect(page.locator('.submission .status')).toHaveText('已发布')
  await nav.getByText('工具库', { exact: true }).click()
  await expect(page.getByRole('link', { name: tool.name })).toBeVisible()
  expect(calls).toContain('GET /config/public')
})

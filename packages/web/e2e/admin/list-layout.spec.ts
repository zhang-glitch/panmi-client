import type { Locator } from '@playwright/test'
import { test, expect } from '../fixtures/portal'
import { candidate, closed, quality, report, reviewItem, stats } from '../../tests/fixtures/moderation'
import { gift } from '../../tests/fixtures/admin'

async function checkRows(rows: Locator, titles: string) {
  await expect(rows).toHaveCount(3)
  const measurements = await rows.evaluateAll(
    (els, titles) =>
      els.map((el) => {
        const rect = el.getBoundingClientRect()
        const action = el.querySelector('.moderation-actions, .member-actions')!.getBoundingClientRect()
        const fields = Array.from(el.querySelectorAll(titles))
        return {
          width: rect.width,
          fits: action.left >= rect.left && action.right <= rect.right && action.bottom <= rect.bottom,
          singleLine: fields.every((field) => field.scrollHeight <= field.clientHeight + 1),
          missing: fields
            .filter(
              (field) =>
                field.textContent?.trim() && field.getAttribute('title') !== field.textContent.trim(),
            )
            .map((field) => field.className),
          clipped: fields.some((field) => field.scrollWidth > field.clientWidth + 1),
        }
      }),
    titles,
  )
  expect(measurements[1].clipped).toBe(true)
  for (const row of measurements) {
    expect(row.missing).toEqual([])
    expect(row.width).toBe(measurements[0].width)
    expect(row.fits).toBe(true)
    expect(row.singleLine).toBe(true)
  }
}

test('审核、举报和用户列表按内容排布，长文省略，详情保留完整内容', async ({ page, calls }) => {
  const long = '示例标题 VeryLongWord'.repeat(12)
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '管理人员', role: 'admin' } }),
  )
  await page.route('**/api/admin/tools', (r) =>
    r.fulfill({
      json: {
        items: [
          {
            ...reviewItem,
            status: 'rejected',
            reason: '请补充说明',
            candidate: { ...candidate, name: '测试333', description: '11', category: '开发工具' },
          },
          {
            ...reviewItem,
            id: 'second',
            submitterName: long,
            candidate: { ...candidate, name: long, description: long },
            approved: undefined,
          },
          {
            ...reviewItem,
            id: 'third',
            candidate: undefined,
            status: 'approved',
            visible: false,
            hiddenReason: long,
          },
        ],
      },
    }),
  )
  await page.goto('/admin/review')
  const tools = page.locator('.review-entry')
  await checkRows(tools, '.record-title h3, .record-author, .record-description')
  const spacing = await tools.first().evaluate((el) => {
    const box = (selector: string) => el.querySelector(selector)!.getBoundingClientRect()
    const title = box('.record-title h3')
    const description = box('.record-description')
    const address = box('.address')
    const meta = box('.record-meta')
    const actions = box('.moderation-actions')
    const summary = box('summary')
    return {
      titleGap: description.top - title.bottom,
      urlGap: address.top - description.bottom,
      metaGap: meta.top - address.bottom,
      footerGap: actions.top - meta.bottom,
      shared: Math.abs(summary.top - actions.top) < 1,
      disjoint: summary.right <= actions.left || summary.top >= actions.bottom,
      summaryHeight: summary.height,
    }
  })
  expect(spacing.titleGap).toBeGreaterThanOrEqual(0)
  expect(spacing.titleGap).toBeLessThanOrEqual(6)
  expect(spacing.urlGap).toBeLessThanOrEqual(4)
  const width = page.viewportSize()!.width
  if (width <= 720) {
    expect(spacing.metaGap).toBeGreaterThanOrEqual(0)
    expect(spacing.metaGap).toBeLessThanOrEqual(4)
    expect(spacing.footerGap).toBeLessThanOrEqual(6)
    expect(spacing.disjoint).toBe(true)
    expect(spacing.summaryHeight).toBeGreaterThanOrEqual(44)
    if (width >= 480) expect(spacing.shared).toBe(true)
  }
  await tools.nth(1).locator('summary').click()
  await expect(tools.nth(1).locator('.comparison')).toContainText(long)
  await page.route('**/api/admin/reports', (r) =>
    r.fulfill({
      json: {
        items: [
          report,
          { ...closed, title: long, reporterName: long, description: long, result: long },
          { ...closed, id: 'third', description: '', result: undefined },
        ],
      },
    }),
  )
  await page.goto('/admin/reports')
  const reports = page.locator('.report-entry')
  await checkRows(reports, '.record-title h3, .record-author, .record-description, .record-note')
  await expect(reports.last().locator('.record-description')).toBeHidden()
  if (width <= 820) {
    const heights = await reports.evaluateAll((rows) => rows.map((row) => row.clientHeight))
    expect(heights[2]).toBeLessThan(heights[0])
  }
  await reports.nth(1).getByRole('button', { name: '详情' }).click()
  const details = page.getByRole('dialog', { name: '举报详情' })
  await expect(details.locator('.record-description')).toHaveText(long)
  await expect(details.locator('.record-note')).toHaveText('处理结果 · ' + long)
  await expect(details.locator('form')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.route('**/api/admin/users*', (r) =>
    r.fulfill({
      json: {
        items: ['用户', long, '小林'].map((nickname, i) => ({
          nickname,
          id: String(i),
          role: i === 2 ? 'admin' : 'user',
          status: 'active',
          balance: 10,
        })),
      },
    }),
  )
  await page.goto('/admin/users')
  await checkRows(page.locator('article.member-row'), '.person strong, .member-id span')
  expect(calls.filter((call) => call.startsWith('POST'))).toEqual([])
})

test('领取记录和来源健康度限制长字段，保留原文、数字和来源入口', async ({ page, calls }) => {
  const long = '示例名VeryLongWord'.repeat(10)
  const userId = 'reader'.repeat(18)
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '管理人员', role: 'admin' } }),
  )
  await page.route('**/api/admin/redeem-codes', (r) => r.fulfill({ json: { items: [gift] } }))
  await page.route('**/api/admin/redeem-codes/gift/records', (r) =>
    r.fulfill({
      json: { items: [{ nickname: long, userId, points: 3, createdAt: reviewItem.createdAt }] },
    }),
  )
  await page.goto('/admin/codes')
  await page.locator('button.records').click()
  const row = page.locator('.redemption')
  await expect(row.locator('strong')).toHaveAttribute('title', long)
  await expect(row.locator('small').first()).toHaveAttribute('title', '用户 ID · ' + userId)
  await expect(row.locator('b')).toHaveText('+3 积分')
  const clipped = (field: Locator) =>
    field.evaluate(
      (el) =>
        el.scrollWidth > el.clientWidth &&
        el.scrollHeight <= el.clientHeight + 1 &&
        getComputedStyle(el).textOverflow === 'ellipsis',
    )
  expect(await clipped(row.locator('strong'))).toBe(true)
  expect(await clipped(row.locator('small').first())).toBe(true)
  const sample = quality[0]
  await page.route('**/api/admin/stats', (r) =>
    r.fulfill({
      json: { ...stats, quality: [{ ...sample, sources: [{ ...sample.sources[0], name: long }] }] },
    }),
  )
  await page.goto('/admin/stats')
  const source = page.locator('.health b a')
  await expect(source).toHaveAttribute('title', long)
  expect(await clipped(source)).toBe(true)
  await expect(page.locator('.health b small')).toHaveText('插件')
  await expect(page.locator('.health')).toContainText('成功 90 / 尝试 100')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(calls.filter((call) => call.startsWith('POST'))).toEqual([])
})

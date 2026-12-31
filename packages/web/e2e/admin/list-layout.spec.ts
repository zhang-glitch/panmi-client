import type { Locator } from '@playwright/test'
import { test, expect } from '../fixtures/portal'
import { candidate, closed, report, reviewItem } from '../../tests/fixtures/moderation'

async function checkRows(rows: Locator, titles: string) {
  await expect(rows).toHaveCount(3)
  const measurements = await rows.evaluateAll(
    (els, titles) =>
      els.map((el) => {
        const rect = el.getBoundingClientRect()
        const action = el.querySelector('.moderation-actions, .member-actions')!.getBoundingClientRect()
        const fields = Array.from(el.querySelectorAll(titles))
        return {
          size: [rect.width, rect.height, action.top - rect.top].map(Math.round),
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
    expect(row.size).toEqual(measurements[0].size)
  }
}

test('审核、举报和用户列表混排长短文本、不同权限和状态后等高，详情保留完整内容', async ({
  page,
  calls,
}) => {
  const long = '示例标题 VeryLongWord'.repeat(12)
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '管理人员', role: 'admin' } }),
  )
  await page.route('**/api/admin/tools', (r) =>
    r.fulfill({
      json: {
        items: [
          reviewItem,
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
  await tools.nth(1).locator('summary').click()
  await expect(tools.nth(1).locator('.comparison')).toContainText(long)
  await page.route('**/api/admin/reports', (r) =>
    r.fulfill({
      json: {
        items: [
          report,
          { ...closed, title: long, reporterName: long, description: long, result: long },
          { ...closed, id: 'third' },
        ],
      },
    }),
  )
  await page.goto('/admin/reports')
  const reports = page.locator('.report-entry')
  await checkRows(reports, '.record-title h3, .record-author, .record-description, .record-note')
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

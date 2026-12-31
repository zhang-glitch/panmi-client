import { expect, test } from '../fixtures/portal'
import { fixture } from '../fixtures/site'
import { toolConfig, trend } from '../../tests/fixtures/admin'
import { report, reviewItem } from '../../tests/fixtures/moderation'
import { notice } from '../../tests/fixtures/site'
import { entry, tool } from '../../tests/fixtures/tools'

const createdAt = '2026-12-15T04:00:00Z'
const code = {
  maskedCode: 'ABC****',
  points: 3,
  type: 'limited',
  used: 2,
  maxUses: 40,
  perUser: 1,
  expiresAt: '2030-12-15T04:00:00Z',
  disabled: false,
}
const message = { ...notice, type: 'notice', read: true, createdAt }
const cases = [
  [
    '积分',
    '/account?tab=transactions',
    '/points/transactions',
    '.transaction',
    { kind: 'signin', delta: 1, balance: 3, createdAt },
  ],
  ['个人收藏', '/account?tab=favorites', '/tools/favorites', '.tool-card', tool],
  ['个人投稿', '/account?tab=submissions', '/tools/mine', '.account-row.submission', entry],
  ['工具库收藏', '/tools', '/tools/favorites', '.personal .tool-card', tool, '我的收藏'],
  ['工具库投稿', '/tools', '/tools/mine', '.personal .submission', entry, '我的投稿'],
  ['公开公告', '/tools', '/notices', '.announcements details', message, '关于我们'],
  ['消息', '/tools', '/messages', '.message-panel details', message, '消息'],
  [
    '用户管理',
    '/admin/users',
    '/admin/users',
    'article.member-row',
    { nickname: '读者', role: 'user', status: 'active', balance: 4 },
  ],
  ['举报管理', '/admin/reports', '/admin/reports', '.moderation-row', report],
  ['工具审核', '/admin/review', '/admin/tools', '.review-entry', reviewItem],
  ['兑换码', '/admin/codes', '/admin/redeem-codes', '.code-card', code],
  [
    '领取记录',
    '/admin/codes',
    '/admin/redeem-codes/gift/records',
    '.redemption',
    { userId: 'reader', nickname: '读者', points: 3, createdAt },
    '领取记录',
  ],
  ['公告管理', '/admin/site', '/admin/notices', '.notice-row', notice, '公告管理'],
  [
    '内容维护',
    '/admin/rankings',
    '/admin/github/' + trend.id + '/content',
    '.repo-entry',
    { usage: '便捷工具', hidden: false, revision: 2 },
    '内容维护',
  ],
  [
    '改动记录',
    '/admin/users',
    '/admin/audit',
    '.audit-dialog details',
    { key: 'site_config', action: 'saveConfig', createdAt },
    '改动记录',
  ],
] as const

for (const [title, path, api, selector, sample, open] of cases) {
  test(title + '单页不显示页尾，滚动续页后在原列表结束', async ({ page, calls }, info) => {
    await page.route('**/api/me', (r) =>
      r.fulfill({ json: { id: 'admin', nickname: '管理员', role: 'super_admin' } }),
    )
    if (path === '/admin/site') await (await fixture(page, 0)).admin()
    if (path === '/admin/rankings') {
      await page.route('**/api/admin/config/tool_config', (r) =>
        r.fulfill({ json: toolConfig, headers: { ETag: '"1"' } }),
      )
    }
    if (open === '领取记录') {
      await page.route('**/api/admin/redeem-codes', (r) =>
        r.fulfill({ json: { items: [{ ...code, id: 'gift' }] } }),
      )
    }
    if (open === '改动记录') {
      await page.route('**/api/admin/users', (r) => r.fulfill({ json: { items: [] } }))
    }
    const items = Array.from({ length: 22 }, (_, i) => ({
      ...sample,
      id: 'row' + i,
      repoId: i + 1,
      fullName: 'demo/sample-' + i,
    }))
    const requests: string[] = []
    let short = true
    await page.route(
      (url) => url.pathname === '/api' + api,
      (route) => {
        const cursor = new URL(route.request().url()).searchParams.get('cursor') || ''
        requests.push(cursor)
        const json = short
          ? { items: items.slice(0, 2) }
          : cursor
            ? { items: items.slice(20) }
            : { items: items.slice(0, 20), nextCursor: 'second' }
        return route.fulfill({ json })
      },
    )
    const visit = async () => {
      await page.goto(path)
      if (open === '公告管理') {
        const header = page.locator('[data-panel="notices"] .el-collapse-item__header')
        if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click()
      } else if (open === '领取记录') await page.locator('button.records').click()
      else if (open) await page.getByRole('button', { name: open, exact: true }).first().click()
    }
    await visit()
    const rows = page.locator(selector)
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toBeVisible()
    await expect(page.locator('.page-tail:visible')).toHaveCount(0)
    short = false
    await visit()
    await expect(rows).toHaveCount(20)
    await page.locator('.page-trigger').scrollIntoViewIfNeeded()
    await expect(rows).toHaveCount(22)
    const end = page.locator('.page-finished')
    await expect(end).toHaveText('没有更多了')
    await end.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await expect(end).toBeInViewport()
    if (title === '用户管理') {
      await expect(page.locator('.members .page-finished')).toBeVisible()
      if (page.viewportSize()!.width <= 820)
        await expect(rows.last()).toHaveCSS('border-bottom-width', '1px')
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(requests).toEqual(['', '', 'second'])
    expect(calls.filter((key) => key.startsWith('POST '))).toEqual([])
    await page.screenshot({ path: info.outputPath('end.png'), animations: 'disabled' })
  })
}

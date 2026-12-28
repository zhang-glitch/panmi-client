import { expect, test } from '../fixtures/portal'

test('同账号跨端到账、免费解锁、换人和过期时只读当前账号的数据', async ({ page, calls }) => {
  const profile = { id: 'first', role: 'user', nickname: '读者', balance: 0 }
  const me: string[] = []
  let summaries = 0
  let owned = false
  let expired = false
  await page.route(/\/api\/me(?:\?avatar=0)?$/, (route) => {
    me.push(new URL(route.request().url()).search)
    return route.fulfill(expired ? { status: 401, json: {} } : { json: profile })
  })
  await page.route('**/api/resource/alpha', (route) => {
    summaries++
    return route.fulfill({
      json: {
        id: 'alpha',
        title: '星空摄影指南',
        type: 'drive',
        source: '公开样本',
        cost: 1,
        isUnlocked: owned,
        balance: expired ? undefined : profile.balance,
        reportStatus: 'none',
      },
    })
  })
  await page.route('**/api/resource/alpha/detail', (route) =>
    route.fulfill({ json: { url: 'https://example.org/share' } }),
  )
  const resume = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  const card = page.locator('.resource-card')
  await page.goto('/resource/alpha')
  await expect(card.getByRole('button', { name: '去赚积分' })).toBeVisible()
  profile.balance = 3
  await resume()
  await expect(card.getByRole('button', { name: '解锁 · 1 积分' })).toBeEnabled()
  await expect(card).toContainText('当前 3 积分')
  // 余额未动也可能在另一端完成授权。
  owned = true
  await resume()
  await expect(card.locator('.shared-link')).toBeVisible()
  profile.id = 'second'
  profile.balance = 2
  owned = false
  await resume()
  await expect(card).toContainText('当前 2 积分')
  await expect(card.locator('.shared-link')).toHaveCount(0)
  await expect.poll(() => calls.filter((key) => key === 'GET /messages/unread-count').length).toBe(4)
  expired = true
  await resume()
  await expect(card.getByRole('button', { name: '登录后查看链接' })).toBeVisible()
  expect(summaries).toBe(5)
  expect(me).toEqual(['', '?avatar=0', '?avatar=0', '?avatar=0', '?avatar=0'])
  expect(calls.filter((key) => key === 'GET /messages/unread-count')).toHaveLength(4)
  expect(calls).not.toContain('GET /points/balance')
  expect(calls).not.toContain('POST /resource/alpha/unlock')
})

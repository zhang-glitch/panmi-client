import { test, expect } from '../fixtures/portal'

test('扫码取消后手动换码，确认响应丢失时通过当前身份恢复登录', async ({ page, calls }) => {
  let polls = 0
  await page.route('**/api/auth/status', async (route) => {
    if (++polls === 1) return route.fulfill({ json: { status: 'cancelled' } })
    // 模拟浏览器已收到登录 Cookie，读取轮询响应体时断线。
    await page.route('**/api/me', (r) =>
      r.fulfill({ json: { id: 'test-reader', nickname: '读者', role: 'user' } }),
    )
    await route.abort('failed')
  })
  await page.goto('/')
  const login = page.getByRole('button', { name: '登录', exact: true })
  await login.click()
  const dialog = page.getByRole('dialog', { name: '微信扫码登录' })
  await expect(dialog.getByRole('img', { name: '登录二维码' })).toBeVisible()
  await expect(dialog).toContainText('已取消登录')
  await dialog.getByRole('button', { name: '重新获取' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(login).toHaveCount(0)
  expect(polls).toBe(2)
  expect(calls.filter((v) => v === 'POST /auth/qrcode')).toHaveLength(2)
  expect(calls.some((v) => v.endsWith('/unlock'))).toBe(false)
})

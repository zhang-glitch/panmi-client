import { test, expect } from '../fixtures/portal'

test('扫码取消后手动换码，确认响应丢失时通过当前身份恢复登录', async ({ page, calls }) => {
  let polls = 0
  await page.emulateMedia({ colorScheme: 'dark' })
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
  await expect(dialog.locator('.el-dialog')).toHaveCSS('background-color', 'rgb(17, 30, 56)')
  await expect(dialog.locator('.el-dialog__title')).toHaveCSS('color', 'rgb(236, 245, 255)')
  await expect(dialog).toContainText('已取消登录')
  await dialog.getByRole('button', { name: '重新获取' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(login).toHaveCount(0)
  expect(polls).toBe(2)
  expect(calls.filter((v) => v === 'POST /auth/qrcode')).toHaveLength(2)
  expect(calls.some((v) => v.endsWith('/unlock'))).toBe(false)
})

test('过期时保留码位，点击刷新恢复扫码', async ({ page, calls }) => {
  await page.route('**/api/auth/status', (route) => route.fulfill({ json: { status: 'expired' } }), {
    times: 1,
  })
  await page.goto('/')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  const frame = page.locator('.login-code')
  await expect(frame.locator('img')).toBeVisible()
  // 弹窗入场动画会改变屏幕坐标，比较码位自身尺寸。
  const dimensions = () => frame.evaluate((el) => [el.clientWidth, el.clientHeight])
  const size = await dimensions()
  await expect(frame).toContainText('二维码已过期')
  expect(await dimensions()).toEqual(size)
  await expect(frame.locator('img')).toHaveAttribute('aria-hidden', 'true')
  const refresh = frame.getByRole('button', { name: '刷新二维码' })
  await expect(refresh).toHaveCSS(
    'background-color',
    await page.locator('#top .login').evaluate((el) => getComputedStyle(el).backgroundColor),
  )
  await refresh.click()
  await expect(frame.getByRole('img')).toBeVisible()
  expect(calls.filter((v) => v === 'POST /auth/qrcode')).toHaveLength(2)
})

test('游客保留站内页签，过期后仅恢复当前目标，不接受外部跳转', async ({ page, calls }) => {
  await page.goto('/points?tab=favorites&redirect=https://example.org')
  await expect(page.locator('.login-account')).toBeVisible()
  await expect(page.locator('.balance-value, .account-tabs, [role=dialog]')).toHaveCount(0)
  expect(calls).not.toContain('POST /auth/qrcode')
  await page.locator('.login-account').click()
  await expect(page.getByRole('link', { name: '图像编辑' })).toBeVisible()
  await page.route(
    '**/api/points/transactions',
    (r) => r.fulfill({ status: 401, json: { code: 'LOGIN_REQUIRED' } }),
    { times: 1 },
  )
  await page.getByRole('button', { name: '积分流水' }).click()
  await expect(page.getByRole('dialog', { name: '微信扫码登录' })).toBeVisible()
  await expect(page.locator('.balance-value, .account-tabs')).toHaveCount(0)
  await expect(page.getByText('暂无积分流水')).toBeVisible()
  await expect(page).toHaveURL(/points\?tab=transactions$/)
  expect(calls.some((v) => v.endsWith('/unlock') || v.endsWith('/redeem'))).toBe(false)
})

import { selectScan } from '../fixtures/fields'
import { test, expect } from '../fixtures/portal'

test('扫码已确认后身份读取持续限流，手动恢复只查询身份', async ({ page, calls }) => {
  let checks = 0,
    polls = 0
  await page.route('**/api/auth/status', async (route) => {
    polls++
    await page.route('**/api/me', (r) =>
      r.fulfill(
        ++checks <= 2
          ? { status: 429, headers: { 'Retry-After': '1' }, json: { code: 'RATE_LIMITED' } }
          : { json: { id: 'reader', nickname: '读者', role: 'user' } },
      ),
    )
    await route.fulfill({ json: { status: 'confirmed' } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await selectScan(page)
  const dialog = page.getByRole('dialog', { name: '微信扫码登录' })
  await dialog.getByRole('button', { name: '重新确认登录' }).click()
  await expect(dialog).toHaveCount(0)
  expect([polls, checks]).toEqual([1, 3])
  expect(calls.filter((v) => v === 'POST /auth/qrcode')).toHaveLength(1)
})

test('已有原生弹窗时身份确认仍可操作，成功后返回原弹窗', async ({ page, calls }) => {
  let blocked = false
  await page.route(/\/api\/me(?:\?avatar=0)?$/, (route) =>
    route.fulfill(
      blocked
        ? { status: 429, headers: { 'Retry-After': '1' }, json: { code: 'RATE_LIMITED' } }
        : { json: { id: 'reader', nickname: '读者', role: 'user' } },
    ),
  )
  await page.goto('/account')
  await page.getByRole('button', { name: '如何赚积分' }).click()
  const guide = page.locator('dialog:modal:not(.session-paused)')
  await expect(guide).toBeVisible()
  blocked = true
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  const retry = page.getByRole('button', { name: '重新确认身份' })
  await expect(retry).toBeVisible()
  await page.keyboard.press('Escape')
  blocked = false
  await retry.click()
  await expect(retry).toHaveCount(0)
  await expect(guide).toBeVisible()
  expect(calls.some((call) => call.startsWith('POST '))).toBe(false)
})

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
  await selectScan(page)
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
  await selectScan(page)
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
  await page.goto('/account?tab=favorites&redirect=https://example.org')
  await expect(page.locator('.login-account')).toBeVisible()
  await expect(page.locator('.balance-value, .account-tabs, [role=dialog]')).toHaveCount(0)
  expect(calls).not.toContain('POST /auth/qrcode')
  await page.locator('.login-account').click()
  await selectScan(page)
  await expect(page.getByRole('link', { name: '图像编辑' })).toBeVisible()
  await page.route(
    '**/api/points/transactions',
    (r) => r.fulfill({ status: 401, json: { code: 'LOGIN_REQUIRED' } }),
    { times: 1 },
  )
  if (page.viewportSize()!.width <= 720) await page.getByRole('button', { name: '返回个人中心' }).click()
  await page.getByRole('button', { name: '积分流水' }).click()
  await selectScan(page)
  await expect(page.getByRole('dialog', { name: '微信扫码登录' })).toBeVisible()
  await expect(page.locator('.balance-value, .account-tabs')).toHaveCount(0)
  await expect(page.getByText('暂无积分流水')).toBeVisible()
  await expect(page).toHaveURL(/account\?tab=transactions$/)
  expect(calls.some((v) => v.endsWith('/unlock') || v.endsWith('/redeem'))).toBe(false)
})

test('动态密钥登录支持切换、错误重试和粘贴，保留当前栏目', async ({ page, calls }) => {
  await page.goto('/account?tab=favorites')
  await page.locator('.login-account').click()
  if (page.viewportSize()!.width > 720) {
    await expect(page.locator('.login-code img')).toBeVisible()
    await page.getByRole('button', { name: '动态密钥', exact: true }).click()
  } else expect(calls).not.toContain('POST /auth/qrcode')
  const dialog = page.getByRole('dialog', { name: '动态密钥登录' })
  const input = dialog.getByRole('textbox', { name: '动态密钥' })
  await input.fill('ABC')
  await input.press('Enter')
  await expect(dialog).toContainText('请输入 6 位')
  expect(calls).not.toContain('POST /auth/dynamic-key')
  await input.fill('AAAA22')
  await input.press('Enter')
  await expect(dialog).toContainText('密钥错误或已失效')
  await expect(input).toHaveValue('')
  await input.fill(' anb-ky2 ')
  await expect(input).toHaveValue('ANBKY2')
  await input.press('Enter')
  await expect(page.getByRole('link', { name: '图像编辑' })).toBeVisible()
  expect(calls.filter((c) => c === 'POST /auth/dynamic-key')).toHaveLength(2)
  expect(calls).not.toContain('POST /auth/status')
  await expect(page).toHaveURL(/account\?tab=favorites$/)
})

test('密钥提交期间不重复发送，响应中断后核对当前身份', async ({ page, calls }) => {
  let count = 0
  await page.route('**/api/auth/dynamic-key', async (route) => {
    count++
    await page.route('**/api/me', (r) =>
      r.fulfill({ json: { id: 'test-reader', nickname: '读者', role: 'user' } }),
    )
    await route.abort('failed')
  })
  await page.goto('/')
  await page.locator('#top .login').click()
  await page.getByRole('button', { name: '动态密钥', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox').fill('ANBKY2')
  await dialog.getByRole('button', { name: '登录', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('#top .login')).toHaveCount(0)
  expect(count).toBe(1)
  expect(calls).not.toContain('POST /auth/status')
})

test('密钥兑换后身份限流可取消等待，手动恢复只查询身份', async ({ page, calls }) => {
  await page.goto('/account?tab=favorites')
  await page.locator('.login-account').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: '动态密钥', exact: true }).click()
  await page.route('**/api/me', (route) =>
    route.fulfill({ status: 429, headers: { 'Retry-After': '60' }, json: { code: 'RATE_LIMITED' } }),
  )
  await dialog.getByRole('textbox').fill('ANBKY2')
  await dialog.getByRole('button', { name: '登录', exact: true }).click()
  await expect(dialog).toContainText('秒后自动确认')
  await expect(dialog.locator('.el-dialog__headerbtn')).toBeVisible()
  await dialog.getByRole('button', { name: '取消等待' }).click()
  await expect(dialog).toHaveCount(0)
  await page.unroute('**/api/me')
  await page.getByRole('button', { name: '重新确认', exact: true }).click()
  await expect(page.getByRole('link', { name: '图像编辑' })).toBeVisible()
  expect(calls.filter((call) => call === 'POST /auth/dynamic-key')).toHaveLength(1)
})

test('管理专区只显示扫码，移动端也不提供动态密钥', async ({ page, calls }) => {
  await page.goto('/admin/sources')
  await page.getByRole('button', { name: '管理员登录' }).click()
  const dialog = page.getByRole('dialog', { name: '微信扫码登录' })
  await expect(dialog.getByRole('img', { name: '登录二维码' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '动态密钥' })).toHaveCount(0)
  expect(calls).not.toContain('POST /auth/dynamic-key')
})

test('没有组合信号和超时 API 时仍可重试、切换扫码和关闭', async ({ page, calls }) => {
  await page.addInitScript(() => {
    for (const name of ['any', 'timeout']) Object.defineProperty(AbortSignal, name, { value: undefined })
    Object.defineProperty(AbortSignal.prototype, 'throwIfAborted', { value: undefined })
  })
  await page.goto('/')
  await page.locator('#top .login').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: '动态密钥', exact: true }).click()
  await dialog.getByRole('textbox').fill('AAAA22')
  await dialog.getByRole('button', { name: '登录', exact: true }).click()
  await expect(dialog).toContainText('密钥错误或已失效')
  await dialog.getByRole('button', { name: '微信扫码', exact: true }).click()
  await expect(dialog.getByRole('img', { name: '登录二维码' })).toBeVisible()
  await dialog.locator('.el-dialog__headerbtn').click()
  await expect(dialog).toHaveCount(0)
  await page.locator('#top .login').click()
  await dialog.getByRole('button', { name: '动态密钥', exact: true }).click()
  await dialog.getByRole('textbox').fill('ANBKY2')
  await dialog.getByRole('button', { name: '登录', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('#top .login')).toHaveCount(0)
  expect(calls.filter((call) => call === 'POST /auth/dynamic-key')).toHaveLength(2)
})

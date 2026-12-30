import { test, expect } from '../fixtures/portal'
import { expectLinkHover } from '../fixtures/linkAction'

test('复核服务异常时遮挡限流草稿，同一管理员可恢复，换人后丢弃旧草稿', async ({ page, calls }, info) => {
  let id = 'alice'
  let offline = false
  let reads = 0
  await page.route(/\/api\/me(?:\?avatar=0)?$/, (route) =>
    route.fulfill(offline ? { status: 503, json: {} } : { json: { id, nickname: id, role: 'admin' } }),
  )
  await page.route('**/api/admin/config/rate_limit_config', (route) => {
    expect(route.request().method()).toBe('GET')
    reads++
    return route.fulfill({
      headers: { ETag: '"1"' },
      json: {
        key: 'rate_limit_config',
        total: { id: 'global', name: '累计', guest: 240, user: 480 },
        routes: [{ id: 'GET /api/search', name: '资源搜索', group: '搜索', guest: 15, user: 30 }],
        overrides: {},
      },
    })
  })
  await page.goto('/admin/limits')
  const input = page.getByLabel('资源搜索 · 游客 IP', { exact: true })
  const retry = page.getByRole('button', { name: '重新确认身份' })
  const resume = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await input.fill('19')
  offline = true
  await resume()
  await expect(retry).toBeVisible()
  await expect(input).toBeHidden()
  await page.screenshot({ path: info.outputPath('recheck.png') })
  offline = false
  await retry.click()
  await expect(input).toBeVisible()
  await expect(input).toHaveValue('19')
  expect(reads).toBe(1)
  offline = true
  await resume()
  await expect(retry).toBeVisible()
  id = 'bob'
  offline = false
  await retry.click()
  await expect(input).toHaveValue('15')
  await expect(page.locator('.admin-save')).toHaveCount(0)
  expect(reads).toBe(2)
})

test('限流冲突可稍后处理、逐项核对，并以最新版本保存双方修改', async ({ page, calls }, info) => {
  const search = 'GET /api/search'
  let version = 1
  let saved: unknown
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 'admin', nickname: '测试', role: 'admin' } }),
  )
  await page.route('**/api/admin/config/rate_limit_config', (route) => {
    const request = route.request()
    if (request.method() === 'PUT') {
      expect(request.headers()['if-match']).toBe('"' + version + '"')
      if (++version === 2) return route.fulfill({ status: 409, json: { code: 'VERSION_CONFLICT' } })
      saved = request.postDataJSON().value
    }
    return route.fulfill({
      headers: { ETag: '"' + version + '"' },
      json: {
        key: 'rate_limit_config',
        total: { id: 'global', name: '累计', guest: 240, user: 480 },
        routes: [{ id: search, name: '资源搜索', group: '搜索与资源', guest: 15, user: 30 }],
        defaultDynamicKeyFailuresPerIp: 8,
        dynamicKeyFailuresPerIp: version === 1 ? 8 : 4,
        overrides: version === 1 ? {} : { [search]: { guest: version === 2 ? 8 : 9, user: 48 } },
      },
    })
  })
  await page.goto('/admin/limits')
  await page.getByLabel('资源搜索 · 游客 IP', { exact: true }).fill('9')
  await page.getByLabel('动态密钥输错上限', { exact: true }).fill('6')
  const save = page.getByRole('button', { name: '保存并生效' })
  await save.click()
  const dialog = page.getByRole('dialog', { name: '处理版本冲突' })
  const apply = dialog.getByRole('button', { name: '应用选择' })
  await expect(apply).toBeDisabled()
  await dialog.getByText('全部用最新配置').click()
  await page.keyboard.press('Escape')
  await expect(page.getByText('处理版本冲突（2）')).toBeFocused()
  await expect(page.getByLabel('动态密钥输错上限', { exact: true })).not.toBeEditable()
  await page.getByLabel('搜索接口').fill('没有匹配的规则')
  await page.getByText('清除筛选').click()
  await page.getByText('处理版本冲突（2）').click()
  await dialog.getByLabel('资源搜索 · 游客 IP · 本页输入').check()
  await expect(apply).toBeEnabled()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('conflict.png') })
  await apply.click()
  expect(version).toBe(2)
  await save.click()
  await expect(save).toHaveCount(0)
  expect(saved).toEqual({ overrides: { [search]: { guest: 9, user: 48 } }, dynamicKeyFailuresPerIp: 4 })
})

test('接口限流支持搜索、分类、错误定位、保存和恢复默认', async ({ page, calls }, info) => {
  const total = { id: 'global', name: '全部接口合计', guest: 240, user: 480 }
  const routes = [
    { id: 'GET /api/search', name: '资源搜索', group: '搜索与资源', guest: 15, user: 30 },
    { id: 'GET /api/search#follow', name: '翻页与轮询', group: '搜索与资源', guest: 60, user: 120 },
    { id: 'GET /api/search/suggest', name: '关键词联想', group: '搜索与资源', guest: 120, user: 180 },
    {
      id: 'GET /api/github/rankings/:id/results',
      name: 'GitHub 榜单',
      group: '工具与榜单',
      guest: 30,
      user: 60,
    },
    {
      id: 'POST /api/auth/mini/dynamic-key',
      name: '生成动态密钥',
      group: '账号与登录',
      guest: 10,
      user: 10,
      note: '成功签发另限每账号每分钟 5 次',
    },
    { id: 'GET /api/points/balance', name: '积分余额', group: '积分与消息', guest: 30, user: 90 },
    { id: 'GET /api/config/public', name: '门户配置', group: '站点服务', guest: 90, user: 120 },
    ...Array.from({ length: 7 }, (_, i) => ({
      id: 'GET /api/admin/example/' + i,
      name: '配置示例 ' + i,
      group: '管理后台',
      guest: 30,
      user: 60,
    })),
    {
      id: 'POST /api/admin/github/preview',
      name: 'GitHub 榜单试查',
      group: '管理后台',
      guest: 10,
      user: 20,
    },
  ]
  const writes: unknown[] = []
  let overrides = {}
  let dynamicKeyFailuresPerIp = 8
  let checks = 0
  await page.route('**/api/me', (route) =>
    ++checks === 1
      ? route.fulfill({ status: 429, headers: { 'Retry-After': '1' }, json: { code: 'RATE_LIMITED' } })
      : route.fulfill({ json: { id: 'admin', nickname: '测试', role: 'admin' } }),
  )
  await page.route('**/api/admin/config/rate_limit_config', (route) => {
    const req = route.request()
    if (req.method() === 'PUT') {
      expect(req.headers()['if-match']).toBe('W/"' + writes.length + '"')
      writes.push(req.postDataJSON().value)
      overrides = req.postDataJSON().value.overrides
      dynamicKeyFailuresPerIp = req.postDataJSON().value.dynamicKeyFailuresPerIp
    }
    return route.fulfill({
      json: {
        key: 'rate_limit_config',
        total,
        routes,
        overrides,
        dynamicKeyFailuresPerIp,
        defaultDynamicKeyFailuresPerIp: 8,
      },
      headers: { ETag: 'W/"' + writes.length + '"' },
    })
  })
  await page.goto('/admin/limits')
  const input = page.getByLabel('资源搜索 · 游客 IP')
  await expect(input).toHaveValue('15')
  expect(checks).toBe(2)
  await expect(page.locator('[data-rule]')).toHaveCount(10)
  const resetCell = page.locator('[data-rule="GET /api/search"] .limit-actions')
  await expect(resetCell).toBeHidden()
  await expect(page.locator('.overall .limit-actions')).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('limits.png') })
  // 模拟在视口底部首次输入。直接用键盘，避免 fill 自动滚动掩盖保存栏遮挡。
  const field = page.getByLabel('门户配置 · 普通用户 ID')
  await field.evaluate(async (el) => {
    const bottom = document.getElementById('bottom')?.getBoundingClientRect()
    const edge = bottom?.height ? bottom.top : window.innerHeight
    window.scrollBy(0, el.getBoundingClientRect().bottom - edge + 12)
    el.focus({ preventScroll: true })
    await new Promise(requestAnimationFrame)
  })
  await page.keyboard.press('Control+a')
  await page.keyboard.type('24')
  await expect(field).toBeFocused()
  await expect
    .poll(() =>
      field.evaluate((el) => {
        const bar = document.querySelector('.admin-save')
        return !!bar && el.getBoundingClientRect().bottom < bar.getBoundingClientRect().top
      }),
    )
    .toBe(true)
  await page.getByRole('button', { name: '撤销修改' }).click()
  await page.getByRole('button', { name: '放弃修改' }).click()
  await expect(field).toHaveValue('120')
  const failureLimit = page.getByLabel('动态密钥输错上限', { exact: true })
  await expect(failureLimit).toHaveValue('8')
  await failureLimit.fill('0')
  await page.getByRole('button', { name: '定位问题' }).click()
  await expect(failureLimit).toBeFocused()
  await failureLimit.fill('4')
  const resetFailures = page.getByRole('button', { name: '恢复默认 · 动态密钥输错上限' })
  await expectLinkHover(resetFailures)
  await resetFailures.click()
  await expect(failureLimit).toHaveValue('8')
  await failureLimit.fill('4')
  await page.getByRole('button', { name: '下一页' }).click()
  const toolbar = page.locator('.toolbar')
  await expect(toolbar).toBeFocused()
  await expect(toolbar).toBeInViewport()
  const preview = page.getByLabel('GitHub 榜单试查 · 普通用户 ID')
  await preview.fill('10001')
  await page.getByRole('button', { name: '上一页' }).click()
  await expect(toolbar).toBeFocused()
  await expect(toolbar).toBeInViewport()
  await expect(preview).toBeHidden()
  await page.getByRole('button', { name: '定位问题' }).click()
  await expect(preview).toBeFocused()
  await preview.fill('20')
  await page.getByRole('button', { name: '上一页' }).click()
  await input.fill('0')
  const save = page.getByRole('button', { name: '保存并生效' })
  await expect(save).toBeDisabled()
  await page.getByRole('button', { name: '管理后台', exact: true }).click()
  await expect(input).toBeHidden()
  await page.getByRole('button', { name: '定位问题' }).click()
  await expect(input).toBeFocused()
  await input.fill('8')
  await page.getByLabel('全部接口合计 · 普通用户 ID').fill('320')
  const resetSearch = page.getByRole('button', { name: '恢复默认 · 资源搜索' })
  await expectLinkHover(page.getByRole('button', { name: '恢复默认 · 全部接口合计' }))
  await expectLinkHover(resetSearch)
  await expect(resetCell).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await page.getByRole('button', { name: /仅看自定义/ }).click()
  await input.fill('')
  await input.pressSequentially('150')
  await expect(input).toHaveValue('150')
  await input.fill('8')
  await expect(page.getByText('关键词联想', { exact: true })).toBeHidden()
  await page.screenshot({ path: info.outputPath('edited.png') })
  await save.click()
  await expect(save).toBeHidden()
  expect(writes).toEqual([
    {
      dynamicKeyFailuresPerIp: 4,
      overrides: { global: { guest: 240, user: 320 }, 'GET /api/search': { guest: 8, user: 30 } },
    },
  ])
  await resetSearch.click()
  await page.getByRole('button', { name: /仅看自定义/ }).click()
  await expect(input).toHaveValue('15')
  await expect(resetCell).toBeHidden()
  await page.getByLabel('搜索接口').fill('/github/')
  await expect(input).toBeHidden()
  await expect(page.getByLabel('GitHub 榜单试查 · 普通用户 ID')).toBeVisible()
  await page.getByRole('button', { name: '全部恢复默认' }).click()
  await page.getByRole('button', { name: '全部恢复', exact: true }).click()
  await save.click()
  await expect(save).toBeHidden()
  expect(writes[1]).toEqual({ overrides: {}, dynamicKeyFailuresPerIp: 8 })
})

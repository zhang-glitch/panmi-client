import { expect, test } from '../fixtures/portal'

// 确保请求一直未返回，量取图标所在行相对当前内容列的位置，排除底部导航。
const pages = [
  ['/github', '/github/rankings/weekly/results', '.rank-output'],
  ['/github?view=list', '/github/rankings/weekly/results', '.rank-output'],
  ['/search?keyword=example', '/search', '.initial-search'],
  ['/tools', '/tools', '.catalog-results'],
  ['/resource/alpha', '/resource/alpha', '.resource-card'],
  ['/account?tab=favorites', '/tools/favorites', '.record-footer.initial-load'],
  ['/admin/users', '/admin/users', '.page-status'],
]

for (const [url, api, area] of pages) {
  test('加载与重试对齐可视窗口中线 ' + url, async ({ page, calls }, info) => {
    if (url.startsWith('/account') || url.startsWith('/admin')) {
      await page.route('**/api/me', (route) =>
        route.fulfill({ json: { id: 'reader', nickname: '用户', role: 'admin' } }),
      )
    }
    let first = true
    let release!: () => void
    const wait = new Promise<void>((resolve) => {
      release = resolve
    })
    let resume!: () => void
    const retried = new Promise<void>((resolve) => {
      resume = resolve
    })
    await page.route(
      (target) => target.pathname === '/api' + api,
      async (route) => {
        if (first) {
          first = false
          await wait
          return route.fulfill({ status: 503, json: { message: '网络异常，请重试' } })
        }
        if (url.startsWith('/github')) await retried
        if (url.startsWith('/admin')) return route.fulfill({ json: { items: [] } })
        await route.fallback()
      },
    )
    const content = page.locator(area)
    let center = 0
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      const loading = content.locator('.brand-loading')
      await expect(loading).toBeVisible()
      await expect
        .poll(() =>
          content.evaluate((el) => {
            const region = el.getBoundingClientRect()
            const icon = el.querySelector('.brand-loading .seek')!.getBoundingClientRect()
            const top = region.top + parseFloat(getComputedStyle(el).paddingTop)
            const bottom = innerHeight - (document.getElementById('bottom')?.offsetHeight ?? 0)
            const target = Math.min((top + bottom) / 2, Math.max(top + 96, bottom / 2))
            return Math.abs(icon.top + icon.height / 2 - target)
          }),
        )
        .toBeLessThan(5)
      center = await loading.evaluate((el) => {
        const rect = el.querySelector('.seek')!.getBoundingClientRect()
        return rect.top + rect.height / 2
      })
      if (url.startsWith('/github')) {
        await expect(page.locator('.ranking-controls')).toBeHidden()
        await expect(page.locator('.board-picker')).toBeVisible()
        const box = (await content.boundingBox())!
        const stage = (await page.locator('.rank-stage').boundingBox())!
        expect(Math.abs(box.width - stage.width)).toBeLessThan(1)
        const text = await loading.evaluate((el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          return range.getBoundingClientRect().toJSON()
        })
        expect(Math.abs(stage.x + stage.width / 2 - (text.x + text.width / 2))).toBeLessThan(6)
        if (url === '/github')
          await page.screenshot({ path: info.outputPath('github-loading.png'), animations: 'disabled' })
      }
    } finally {
      release()
    }
    const retry = content.locator('.fill-retry')
    await expect(retry).toHaveCount(1)
    await expect(content.locator('.brand-loading')).toHaveCount(0)
    await expect(retry.getByRole('alert')).toHaveText('网络异常')
    await expect
      .poll(() =>
        retry.evaluate((el, center) => {
          const [hint, action] = Array.from(el.children, (child) => child.getBoundingClientRect())
          const bounds = el.parentElement!.getBoundingClientRect()
          return Math.max(
            Math.abs(action.y + action.height / 2 - center),
            Math.abs(hint.y + hint.height / 2 - center),
            Math.abs((hint.left + action.right - bounds.left - bounds.right) / 2),
          )
        }, center),
      )
      .toBeLessThan(3)
    const controls = page.locator('.rank-controls')
    const github = url.startsWith('/github')
    if (github) {
      await expect(controls).toHaveCSS('display', 'none')
      await expect(page.locator('.boards button[aria-pressed=true]')).toBeVisible()
      await expect(page.getByRole('group', { name: '显示方式' })).toHaveCount(0)
      const stage = (await page.locator('.rank-stage').boundingBox())!
      const output = (await content.boundingBox())!
      expect(Math.abs(stage.width - output.width)).toBeLessThan(1)
      await page.screenshot({ path: info.outputPath('ranking-retry.png'), animations: 'disabled' })
    }
    try {
      await retry.getByRole('button', { name: '重试' }).click()
      await expect(retry).toHaveCount(0)
      if (github) {
        await expect(content.locator('.brand-loading')).toBeVisible()
        await expect(controls).toHaveCSS('display', 'none')
      }
    } finally {
      resume()
    }
    await expect(page.locator(area + ' .brand-loading')).toHaveCount(0)
    if (github) {
      await expect(page.locator('.ranking-controls')).toBeVisible()
      await expect(controls.locator('.switcher [aria-pressed=true]')).toHaveText(
        url.includes('view=list') ? '列表' : '海报',
      )
      await expect(page.locator('.rank-info')).toBeVisible()
    }
  })
}

test('我的投稿和站点配置都失败时只有一个重试，一次恢复两项', async ({ page, calls }, info) => {
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 'reader', nickname: '用户', role: 'admin' } }),
  )
  let configs = 0
  let requests = 0
  await page.route('**/api/config/public', (route) =>
    ++configs === 1 ? route.abort() : route.fallback(),
  )
  await page.route('**/api/tools/mine*', (route) =>
    ++requests === 1 ? route.abort() : route.fallback(),
  )
  await page.goto('/tools')
  await page.getByRole('button', { name: '我的投稿' }).click()
  const error = page.locator('#main .retry-note')
  await expect(error).toHaveCount(1)
  await expect(error.getByRole('alert')).toHaveText('网络异常')
  await expect(page.getByText('站点配置暂不可用')).toHaveCount(0)
  const button = page.getByRole('button', { name: '重试', exact: true })
  await expect(button).toHaveCount(1)
  await expect(button.locator('svg')).toHaveCount(1)
  await expect
    .poll(() =>
      error.evaluate((el) => {
        const action = el.querySelector('button')!.getBoundingClientRect()
        const bottom = innerHeight - (document.getElementById('bottom')?.offsetHeight ?? 0)
        return Math.abs(action.y + action.height / 2 - bottom / 2)
      }),
    )
    .toBeLessThan(2)
  await page.screenshot({ path: info.outputPath('mine-error.png'), animations: 'disabled' })
  await button.click()
  await expect(error).toHaveCount(0)
  await expect(page.locator('.personal .empty-state')).toBeVisible()
  expect([configs, requests]).toEqual([2, 2])
  expect(calls).toContain('GET /config/public')
})

test('工具库多行筛选下的重试对准窗口中线，滚动返回不下移', async ({ page, calls }, info) => {
  test.skip(page.viewportSize()!.width !== 1440)
  await page.setViewportSize({ width: 1368, height: 920 })
  await page.route('**/api/tools?*', (route) => route.abort())
  await page.goto('/tools')
  const retry = page.locator('.catalog-results .page-retry')
  const y = () =>
    retry.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return r.y + r.height / 2
    })
  await expect.poll(y).toBeCloseTo(460, 0)
  await page.mouse.wheel(0, 180)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
  await page.mouse.wheel(0, -600)
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect.poll(y).toBeCloseTo(460, 0)
  await page.screenshot({ path: info.outputPath('tool-viewport.png'), animations: 'disabled' })
  expect(calls).toContain('GET /config/public')
})

test('个人中心余额和已解锁资源读取同时失败时不追加错误横条', async ({ page, calls }, info) => {
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 'reader', nickname: '用户', role: 'admin' } }),
  )
  await page.route('**/api/points/balance*', (route) => route.abort(), { times: 1 })
  await page.route('**/api/resources/unlocked*', (route) => route.abort(), { times: 1 })
  await page.goto('/account?tab=unlocked')
  const retry = page.locator('.record-footer .page-retry')
  await expect(retry).toBeVisible()
  const balance = page.getByRole('button', { name: '刷新积分' })
  if (page.viewportSize()!.width > 720) await expect(balance).toBeVisible()
  await expect(page.locator('.balance-issue')).toHaveCount(0)
  await expect(page.getByText('网络异常', { exact: true })).toHaveCount(1)
  await page.screenshot({ path: info.outputPath('account-error.png'), animations: 'disabled' })
  await retry.click()
  await expect(retry).toHaveCount(0)
  expect(calls).toContain('GET /resources/unlocked')
  if (page.viewportSize()!.width > 720) {
    await balance.click()
    await expect(balance).toHaveCount(0)
    expect(calls).toContain('GET /points/balance')
  }
})

test('同一批请求断网时，门户与管理端只保留一处加载失败反馈', async ({ page, calls }) => {
  const width = page.viewportSize()!.width
  test.skip(width !== 375 && width !== 1440)
  test.setTimeout(90000)
  const sections = [
    'sources',
    'search',
    'limits',
    'rules',
    'tools',
    'rankings',
    'users',
    'codes',
    'review',
    'site',
    'stats',
    'reports',
  ]
  const pages = [
    '/',
    '/faq',
    '/github',
    '/search?keyword=test',
    '/resource/alpha',
    '/tools',
    '/account',
    ...['unlocked', 'favorites', 'submissions', 'transactions', 'settings'].map(
      (tab) => '/account?tab=' + tab,
    ),
    ...sections.map((path) => '/admin/' + path),
  ]
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/me')
        return route.fulfill({ json: { id: 'reader', nickname: '用户', role: 'admin' } })
      if (path === '/api/messages/unread-count') return route.fallback()
      return route.fulfill({ status: 503, json: { message: '网络异常，请重试' } })
    },
  )
  for (const path of pages) {
    await test.step(path, async () => {
      await page.goto(path)
      const configOnly =
        ['/', '/faq', '/github', '/account?tab=settings'].includes(path) ||
        (path === '/account' && width === 375)
      const message = page.getByRole('alert')
      await expect(message).toHaveText(configOnly ? '站点配置暂不可用' : '网络异常')
      await expect(page.locator('.retry-note')).toHaveCount(1)
      await expect(page.locator('.page-retry')).toBeInViewport()
      await expect(
        page.locator('.balance-issue, .el-message--error, .success-feedback, .fill-loading'),
      ).toHaveCount(0)
    })
  }
  expect(calls).toContain('GET /messages/unread-count')
})

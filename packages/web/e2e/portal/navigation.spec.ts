import { selectScan, toggleToolTag } from '../fixtures/fields'
import { test, expect } from '../fixtures/portal'

test('工具库、榜单、个人中心和消息已读', async ({ page, calls }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '关闭提示' }).click()
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await selectScan(page)
  await expect(page.getByRole('button', { name: '登录', exact: true })).toHaveCount(0)
  const nav = page.getByRole('navigation')
  await nav.getByText('工具库').click()
  await expect(page.getByRole('link', { name: '样例工具' })).toBeVisible()
  await nav.getByText('GitHub 榜').click()
  await expect(page.getByText('demo/sample', { exact: false })).toBeVisible()
  await expect(page.getByLabel('搜索工具')).toHaveCount(0)
  await nav.getByText('个人中心').click()
  await expect(page.getByText('今日已签到')).toBeVisible()
  await page.getByRole('button', { name: '消息' }).click()
  await expect(page.locator('.inbox .count')).toHaveText('1')
  await page.getByText('投稿审核', { exact: true }).click()
  await page.getByText('兑换到账', { exact: true }).click()
  await expect(page.locator('.inbox details[open]')).toHaveCount(1)
  await expect(page.locator('.inbox details[open] .note-title')).toHaveText('兑换到账')
  const body = page.locator('.inbox details[open] p')
  await expect(body).toHaveCSS('border-left-width', '0px')
  await expect(body).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await page.getByText('仅看未读', { exact: true }).click()
  await expect(page.getByRole('switch', { name: '仅看未读' })).toBeChecked()
  await expect(page.locator('.inbox summary')).toHaveCount(1)
  await page.locator('.inbox summary').first().click()
  await expect(page.getByText('消息正文', { exact: false })).toBeVisible()
  await expect(page.locator('.inbox .note-title').first()).toHaveText('公告示例')
  await expect(page.locator('.inbox .count')).toHaveCount(0)
  await page.locator('.inbox summary').click()
  await expect(page.getByText('暂无未读消息')).toBeVisible()
  expect(calls).toContain('PUT /messages/notice/read')
  await page.keyboard.press('Escape')
  await expect(page.locator('#msgBtn')).toBeFocused()
  await expect(page.locator('#msgBtn')).toHaveAttribute('aria-expanded', 'false')
  const theme = page.getByRole('button', { name: /主题切换/ })
  await theme.press('Enter')
  await page.getByRole('button', { name: '暗色', exact: true }).press('Enter')
  await expect(theme).toBeFocused()
  await nav.getByText('搜索', { exact: true }).click()
  await expect(page.locator('.hot')).toBeVisible()
  await expect(page.locator('#firstTip')).toHaveCount(0)
})
test('已读业务通知分别跳到本人投稿、积分流水和可用资源', async ({ page, calls }) => {
  await page.goto('/tools')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await selectScan(page)
  await expect(page.getByRole('button', { name: '登录', exact: true })).toHaveCount(0)
  for (const [title, action, path] of [
    ['投稿审核', '查看我的投稿', '/account?tab=submissions'],
    ['兑换到账', '查看积分流水', '/account?tab=transactions'],
    ['举报结案', '查看资源', '/resource/alpha'],
  ]) {
    await page.getByRole('button', { name: '消息' }).click()
    await page.getByText(title, { exact: true }).click()
    await page.locator('.inbox').getByRole('link', { name: action }).click()
    await expect(page).toHaveURL(path)
    await expect(page.locator('#panel')).toHaveCount(0)
  }
  expect(calls.filter((call) => call.startsWith('PUT /messages/'))).toEqual([])
  expect(calls).not.toContain('POST /resource/alpha/unlock')
})

test('消息与主题一次切换，键盘循环后还焦，工具筛选和个人搜索保留', async ({ page, calls }) => {
  await page.goto('/tools')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const nav = page.getByRole('navigation')
  await button('登录').click()
  await selectScan(page)
  await expect(button('登录')).toHaveCount(0)
  await button('消息').click()
  await expect(page.locator('.inbox')).toBeVisible()
  const theme = page.locator('.theme-toggle')
  await theme.click()
  await expect(button('跟随系统')).toBeVisible()
  await page.keyboard.press('Shift+Tab')
  await expect(button('跟随系统')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button('亮色')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(theme).toBeFocused()
  await button('设计').click()
  await page.getByLabel('搜索工具').fill('样例')
  await toggleToolTag(page, '设计')
  await expect(page.locator('.catalog-empty')).toBeVisible()
  await nav.getByText('GitHub 榜').click()
  await button('开发工具榜').click()
  await expect(page).toHaveURL(/board=dev/)
  await page.goBack()
  await expect(page.getByLabel('搜索工具')).toHaveValue('样例')
  await expect(button('设计')).toHaveAttribute('aria-pressed', 'true')
  if (page.viewportSize()!.width <= 720)
    await expect(page.locator('.active-options button')).toHaveText('#设计 ×')
  else await expect(button('# 设计')).toHaveAttribute('aria-pressed', 'true')
  await page.route('**/api/resources/unlocked*', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 'tutorial',
            title: '设计教程',
            available: true,
            type: 'pan',
            source: '学习资料',
            unlockedAt: '2026-12-27T04:00:00Z',
          },
        ],
      },
    }),
  )
  await nav.getByText('个人中心').click()
  const phone = page.viewportSize()!.width <= 720
  if (phone) await button('已解锁资源').click()
  const keyword = page.getByLabel('搜索已解锁资源')
  await keyword.fill('教程')
  if (phone) await button('返回个人中心').click()
  await button('积分流水').click()
  if (phone) await button('返回个人中心').click()
  await button('已解锁资源').click()
  await expect(keyword).toHaveValue('教程')
  expect(calls).toContain('GET /tools')
})

test('首页收到新公告时同步未读红点，不用打开消息面板', async ({ page, calls }) => {
  let published = false
  await page.route('**/api/notices/latest', (r) =>
    r.fulfill({
      json: {
        notice: published
          ? {
              id: 'fresh',
              title: '新公告',
              body: '新正文',
              publishedAt: '2026-12-20T09:30:00.000Z',
            }
          : null,
      },
    }),
  )
  await page.route('**/api/messages/unread-count', (r) =>
    r.fulfill({ json: { count: published ? 1 : 0 } }),
  )
  await page.goto('/')
  await expect(page.locator('#firstTip')).toBeVisible()
  const latest = page.waitForResponse('**/api/notices/latest')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await selectScan(page)
  await latest
  await expect(page.getByRole('button', { name: '登录', exact: true })).toHaveCount(0)
  await expect(page.locator('#msgBtn i')).toHaveCount(0)
  published = true
  await page.evaluate(() =>
    window.dispatchEvent(new StorageEvent('storage', { key: 'panmi-notices-updated' })),
  )
  await expect(page.getByRole('complementary', { name: '最新公告' })).toContainText('新公告')
  await expect(page.locator('#msgBtn i')).toHaveCount(1)
  expect(calls.some((key) => key.endsWith('/read'))).toBe(false)
})

test('热词保留完整搜索，消息内部滚动不收起，页面滚动关闭，个人中心链接直达流水', async ({
  page,
  calls,
}, info) => {
  const word = '搜索教程与设计资源'.repeat(5)
  await page.route('**/api/search/hot-keywords', (r) =>
    r.fulfill({ json: { items: ['摄影', '前端开发', word, '视频制作', '模板'] } }),
  )
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'reader', nickname: '读者', role: 'user' } }),
  )
  await page.route('**/api/messages', (r) =>
    r.fulfill({
      json: {
        items: Array.from({ length: 10 }, (_, i) => ({
          id: String(i),
          type: i % 2 ? 'notice' : 'redeem',
          title: i % 2 ? '本周站点更新' : '兑换成功',
          body: i % 2 ? '更新了工具分类。' : '获得 5 积分',
          read: true,
          createdAt: '2026-12-15T04:00:00Z',
        })),
      },
    }),
  )
  await page.goto('/')
  const keyword = page.getByTitle(word)
  await expect(keyword).toBeVisible()
  expect(await keyword.locator('span').evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await page.getByRole('button', { name: '消息' }).click()
  await page.locator('#panel summary').first().click()
  await expect(page.locator('#panel details[open] .note-content')).toBeVisible()
  await page.screenshot({ path: info.outputPath('inbox.png'), animations: 'disabled' })
  await page.locator('#panel').evaluate((el) => (el.scrollTop = 40))
  await expect(page.locator('#panel')).toBeVisible()
  await page.evaluate(() => window.scrollBy(0, 100))
  await expect(page.locator('#panel')).toHaveCount(0)
  await keyword.click()
  await expect.poll(() => new URL(page.url()).searchParams.get('keyword')).toBe(word)
  await page.goto('/account?tab=transactions')
  await expect(page).toHaveURL('/account?tab=transactions')
  expect(calls).toContain('GET /config/public')
})

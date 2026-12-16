import { test, expect } from '../fixtures/portal'

test('工具库、榜单、个人中心和消息已读', async ({ page, calls }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '关闭提示' }).click()
  await page.getByRole('button', { name: '登录', exact: true }).click()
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
  await page.locator('.inbox summary').first().click()
  await expect(page.getByText('消息正文', { exact: false })).toBeVisible()
  await expect(page.locator('.inbox summary').first()).toHaveText('公告示例')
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
  await expect(page.getByRole('button', { name: '登录', exact: true })).toHaveCount(0)
  for (const [title, action, path] of [
    ['投稿审核', '查看我的投稿', '/points?tab=submissions'],
    ['兑换到账', '查看积分流水', '/points?tab=transactions'],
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

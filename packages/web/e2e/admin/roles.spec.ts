import { test, expect } from '../fixtures/portal'

test('超级管理员在用户管理中授予和撤销权限', async ({ page, calls }) => {
  // 启动门户公共接口夹具，仅覆盖这次授权流程的身份与用户请求。
  expect(calls).toHaveLength(0)
  const id = '1234567890abcdef12345678'
  let role = 'user'
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'owner', nickname: '站长', role: 'super_admin' } }),
  )
  await page.route('**/api/admin/users', (r) =>
    r.fulfill({ json: { items: [{ id, nickname: '微信用户', role, balance: 0, status: 'active' }] } }),
  )
  await page.route('**/api/admin/users/' + id + '/role', (r) => {
    expect(r.request().method()).toBe('PUT')
    expect(r.request().postDataJSON().reason).toBe('值班交接')
    role = r.request().postDataJSON().role
    return r.fulfill({ json: { id, role } })
  })
  await page.goto('/admin/users')
  const actions = page.locator('.member-actions')
  await expect(actions.getByRole('button')).toHaveText(['调整积分', '授予管理员', '封禁'])
  await expect(actions.locator('svg')).toHaveCount(0)
  expect(await actions.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  for (const [action, expected] of [
    ['授予管理员', 'admin'],
    ['撤销管理员', 'user'],
  ]) {
    await page.getByRole('button', { name: action, exact: true }).click()
    const modal = page.getByRole('dialog')
    await expect(modal).toContainText(id)
    await modal.locator('textarea').fill('值班交接')
    await modal.getByRole('button', { name: '确认' + action }).click()
    await page.locator('.app-confirm .el-button--primary').click()
    await expect(page.getByText(action + '成功，目标用户需重新登录')).toBeVisible()
    expect(role).toBe(expected)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

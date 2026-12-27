import { choose } from '../fixtures/fields'
import { test, expect } from '../fixtures/portal'
import { fixture, capture } from '../fixtures/site'
test('上传与排序写入站点草稿，单独发布公告，保存后门户读取新配置', async ({ page, calls }, info) => {
  const { state, png, admin } = await fixture(page, 3)
  await admin()
  await page.goto('/admin/site')
  const button = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await expect(page.locator('.qr-rail')).toHaveCount(0)
  const section = (name: string) => page.locator('[data-panel="' + name + '"] .el-collapse-item__header')
  await expect(section('information')).toHaveAttribute('aria-expanded', 'true')
  await expect(section('qr')).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.config-status')).toHaveCount(0)
  await capture(page, info, 'site')
  await page.getByLabel('站点名称').fill('')
  await section('information').click()
  await section('guidance').click()
  await button('定位问题')
  await expect(section('information')).toHaveAttribute('aria-expanded', 'true')
  await expect(section('guidance')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByLabel('站点名称')).toBeFocused()
  await page.getByLabel('站点名称').fill('盘觅新站'.repeat(8))
  await section('qr').click()
  await expect(page.getByText('盘觅公众号', { exact: true })).toBeVisible()
  await page
    .getByText('二维码入口', { exact: true })
    .evaluate((el) => el.closest('[data-panel]')!.scrollIntoView({ block: 'start' }))
  await capture(page, info, 'site-qr')
  await page.getByLabel(/意见反馈/).fill('help@example.test')
  await page.getByRole('button', { name: '移动 q2' }).press('Home')
  const toggle = page.getByRole('switch', { name: '启用 盘觅小程序' })
  await expect(toggle).toBeChecked()
  await page.locator('.app-switch').filter({ has: toggle }).click()
  await expect(toggle).not.toBeChecked()
  await page.getByRole('button', { name: /新增二维码/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('名称', { exact: true }).fill('新入口')
  await dialog.getByRole('textbox', { name: '短名' }).fill('新码')
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: png })
  await expect(dialog.locator('img')).toBeVisible()
  expect(state.uploads).toBe(0)
  await dialog.getByText('应用到草稿').click()
  await expect(page.getByText('新入口', { exact: true })).toBeVisible()
  expect(state.uploads).toBe(1)
  await section('notices').click()
  await page.getByText('新增公告', { exact: true }).click()
  await dialog.getByLabel('公告标题').fill('本周更新')
  await dialog.getByLabel('公告正文').fill('新入口上线')
  await expect(dialog.getByText('保存草稿')).toBeVisible()
  await dialog.getByRole('button', { name: '预览' }).click()
  await expect(dialog.locator('article')).toContainText('新入口上线')
  await choose(page, '发布状态', 'true')
  await dialog.getByRole('button', { name: '发布公告' }).click()
  await page.locator('.app-confirm .el-button--primary').click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('本周更新', { exact: true })).toBeVisible()
  expect(state.saves).toBe(0)
  await page.getByText('保存并生效', { exact: true }).click()
  await expect(page.getByText('配置已生效', { exact: true })).toBeVisible()
  expect(state.saves).toBe(1)
  expect(state.site.qrCodes.map((q) => q.imageKey)).toEqual([
    'code2.png',
    'code0.png',
    'code1.png',
    'uploaded.png',
  ])
  await expect(page.locator('.logo')).toContainText('盘觅新站')
  expect(
    await page.evaluate(() => {
      const logo = document.querySelector('.logo')!.getBoundingClientRect()
      const nav = document.querySelector('#top nav')!.getBoundingClientRect()
      const tools = document.querySelector('#top .right')!.getBoundingClientRect()
      return (
        logo.right <= (nav.width ? nav.left : tools.left) &&
        document.documentElement.scrollWidth <= innerWidth
      )
    }),
  ).toBe(true)
  await page.locator('.logo').click()
  await expect(page.getByRole('contentinfo').getByRole('link', { name: '意见反馈' })).toHaveAttribute(
    'href',
    'mailto:help@example.test',
  )
  // 门户必须按公共配置展示新顺序，停用项不能泄漏，新增图片能从“更多”或窄屏面板打开。
  if (page.viewportSize()!.width >= 768) {
    await expect(page.locator('.qr-trigger')).toHaveText(['社区', '公众号', '更多'])
    await page.locator('.qr-trigger').last().click()
    await expect(page.locator('.qr-choice')).toHaveText(['新入口'])
    await page.locator('.qr-choice').click()
  } else {
    await page.getByRole('button', { name: '扫码关注' }).click()
    await expect(dialog.locator('.chip')).toHaveText(['社区', '公众号', '新码'])
    await dialog.getByText('新码', { exact: true }).click()
  }
  await expect(page.getByRole('img', { name: '新入口' })).toHaveAttribute(
    'src',
    '/api/qr-images/uploaded.png',
  )
  await page.keyboard.press('Escape')
  await page.getByText('关于我们', { exact: true }).click()
  await dialog.getByText('本周更新').click()
  await expect(dialog).toContainText('新入口上线')
  expect(calls.some((c) => c.includes('/read'))).toBe(false)
})

test('浏览器返回时取消离开，保留公告草稿和焦点所在页面', async ({ page, calls }) => {
  await page.route('**/api/admin/users*', (r) => r.fulfill({ json: { items: [] } }))
  const { admin, state } = await fixture(page, 1)
  await admin()
  await page.goto('/admin/site')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.locator('#admin-links a[href="/admin/users"]').evaluate((el: HTMLElement) => el.click())
  await expect(page).toHaveURL('/admin/users')
  await page.locator('#admin-links a[href="/admin/site"]').evaluate((el: HTMLElement) => el.click())
  await page.getByRole('button', { name: /公告管理/ }).click()
  await button('新增公告').click()
  const title = page.getByLabel('公告标题')
  await title.fill('保留草稿')
  await page.evaluate(() => history.back())
  await button('继续编辑').click()
  await expect(page).toHaveURL('/admin/site')
  await expect(page.locator('.app-confirm')).toHaveCount(0)
  await expect(title).toHaveValue('保留草稿')
  await page.evaluate(() => history.back())
  await page.locator('.app-confirm .el-button--primary').click()
  await expect(page).toHaveURL('/admin/users')
  await expect(title).toHaveCount(0)
  expect(state.notes).toHaveLength(1)
  expect(calls.every((key) => key.startsWith('GET '))).toBe(true)
})

test('站点折叠项跨刷新记忆，支持全部收起和展开', async ({ page, calls }) => {
  const { admin } = await fixture(page, 1)
  await admin()
  await page.goto('/admin/site')
  const qr = page.locator('[data-panel=qr] .el-collapse-item__header')
  await qr.press('Enter')
  await expect(qr).toHaveAttribute('aria-expanded', 'true')
  await page.reload()
  await expect(qr).toHaveAttribute('aria-expanded', 'true')
  await page.getByText('全部展开').click()
  await page.getByText('全部收起').click()
  await page.reload()
  await expect(qr).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.el-collapse-item__header[aria-expanded=true]')).toHaveCount(0)
  expect(calls.every((key) => key.startsWith('GET '))).toBe(true)
})

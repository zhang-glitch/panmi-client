import { test, expect } from '../fixtures/portal'
import { fixture, capture } from '../fixtures/site'
test('上传与排序写入站点草稿，单独发布公告，保存后门户读取新配置', async ({ page, calls }, info) => {
  const { state, png, admin } = await fixture(page, 3)
  await admin()
  await page.goto('/admin/site')
  await expect(page.getByText('盘觅公众号', { exact: true })).toBeVisible()
  await expect(page.locator('.qr-rail')).toHaveCount(0)
  await expect(page.locator('.site-settings > fieldset')).toHaveCSS('border-top-width', '0px')
  await capture(page, info, 'site')
  await page
    .getByText('二维码入口', { exact: true })
    .evaluate((el) => el.closest('section')!.scrollIntoView({ block: 'start' }))
  await capture(page, info, 'site-qr')
  await page.getByLabel('站点名称').fill('盘觅新站'.repeat(8))
  await page.getByLabel(/意见反馈/).fill('help@example.test')
  await page.getByRole('button', { name: '移动 q2' }).press('Home')
  const toggle = page.getByRole('switch', { name: '启用 盘觅小程序' })
  await expect(toggle).toBeChecked()
  await page.locator('.app-switch').filter({ has: toggle }).click()
  await expect(toggle).not.toBeChecked()
  await page.getByRole('button', { name: /新增二维码/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('名称', { exact: true }).fill('新入口')
  await dialog.getByLabel('短名').fill('新码')
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: png })
  await expect(dialog.locator('img')).toBeVisible()
  expect(state.uploads).toBe(0)
  await dialog.getByText('应用到草稿').click()
  await expect(page.getByText('新入口', { exact: true })).toBeVisible()
  expect(state.uploads).toBe(1)
  await page.getByText('新增公告', { exact: true }).click()
  await dialog.getByLabel('公告标题').fill('本周更新')
  await dialog.getByLabel('公告正文').fill('新入口上线')
  await dialog.getByRole('button', { name: '发布公告' }).click()
  await expect(page.getByText('本周更新', { exact: true })).toBeVisible()
  expect(state.saves).toBe(0)
  await page.getByText('保存并生效', { exact: true }).click()
  await expect(page.getByText('已生效', { exact: true })).toBeVisible()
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
  await expect(page.locator('footer a')).toHaveAttribute('href', 'mailto:help@example.test')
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

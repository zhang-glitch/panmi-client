import { choose, expectPhoneFields } from '../fixtures/fields'
import { test, expect } from '../fixtures/portal'
import { fixture, capture } from '../fixtures/site'
test('上传与排序写入站点草稿，单独发布公告，保存后门户读取新配置', async ({ page, calls }, info) => {
  const { state, png, admin } = await fixture(page, 3)
  state.notes[0] = { ...state.notes[0], body: state.notes[0].body.repeat(6) }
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
  const firstRow = page.locator('.qr-list .ordered-item').first()
  const bounds = await firstRow.evaluate((row) => {
    const box = (selector: string) => row.querySelector(selector)!.getBoundingClientRect()
    return [
      row.getBoundingClientRect().left,
      box('.handle').right,
      box('.app-select').right,
      box('.app-switch').left,
      box('.app-switch').right,
      box('.site-action').left,
      box('.remove').right,
      row.getBoundingClientRect().right,
    ]
  })
  expect(bounds).toEqual([...bounds].sort((a, b) => a - b))
  await capture(page, info, 'site-qr')
  await page.locator('.qr-thumb').first().click()
  await expect(page.getByRole('dialog', { name: '二维码预览' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByLabel(/意见反馈/).fill('help@example.test')
  await page.getByRole('button', { name: '移动 q2' }).press('Home')
  const toggle = page.getByRole('switch', { name: '启用 盘觅小程序' })
  await expect(toggle).toBeChecked()
  await page.locator('.app-switch').filter({ has: toggle }).click()
  await expect(toggle).not.toBeChecked()
  await page.getByRole('button', { name: /新增二维码/ }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: '上传二维码图片' })).toBeVisible()
  await dialog.getByLabel('名称', { exact: true }).fill('新入口')
  await expect(dialog.getByRole('textbox')).toHaveCount(2)
  await dialog.getByRole('textbox', { name: /说明/ }).fill('扫码加入交流群')
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: png })
  await expect(dialog.locator('img')).toBeVisible()
  const replace = dialog.getByRole('button', { name: '替换二维码图片' })
  const tiny = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    return canvas.toDataURL().split(',')[1]
  })
  const previous = await dialog.locator('img').getAttribute('src')
  // 等入场动画完成再取基准，避免把尚未结束的位移误判为错误提示挤动表单。
  await dialog.evaluate(async (node) => {
    await Promise.all(node.getAnimations().map((animation) => animation.finished))
  })
  await expectPhoneFields(dialog.getByRole('textbox'))
  const fieldBefore = await dialog.getByLabel('名称', { exact: true }).boundingBox()
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'small.png',
    mimeType: 'image/png',
    buffer: Buffer.from(tiny, 'base64'),
  })
  const message = dialog.locator('.el-message--error')
  await expect(message).toContainText('128 × 128')
  await expect(message).toContainText('已保留原图')
  await expect(dialog.locator('form [role=alert]')).toHaveCount(0)
  expect(await dialog.locator('img').getAttribute('src')).toBe(previous)
  expect(await dialog.getByLabel('名称', { exact: true }).boundingBox()).toEqual(fieldBefore)
  await message.locator('.el-message__closeBtn').click()
  await expect(message).toHaveCount(0)
  await dialog.getByRole('button', { name: '关闭', exact: true }).press('Tab')
  await expect(replace).toBeFocused()
  await expect(dialog.locator('.replace')).toHaveCSS('opacity', '1')
  await replace.press('Tab')
  await replace.hover()
  await expect(dialog.locator('.replace')).toHaveCSS('opacity', '1')
  const pick = page.waitForEvent('filechooser')
  await replace.click()
  await (await pick).setFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: png })
  await expect(dialog.locator('img')).toBeVisible()
  await dialog.screenshot({ path: info.outputPath('qr-editor.png'), animations: 'disabled' })
  expect(state.uploads).toBe(0)
  await dialog.getByText('应用到草稿').click()
  await expect(page.getByText('新入口', { exact: true })).toBeVisible()
  expect(state.uploads).toBe(1)
  await section('notices').click()
  await page.locator('[data-panel="qr"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  if (page.viewportSize()!.width <= 720) await expect(page.locator('.back-top')).toBeHidden()
  await page.screenshot({ path: info.outputPath('site-managers.png'), animations: 'disabled' })
  const firstNotice = page.locator('.notice-body').first()
  await firstNotice.locator('summary').click()
  await expect(firstNotice.locator('p')).toBeVisible()
  await firstNotice.locator('summary').click()
  await expect(firstNotice.locator('p')).toBeHidden()
  await page.getByText('新增公告', { exact: true }).click()
  await dialog.getByLabel('公告标题').fill('本周更新')
  await dialog.getByLabel('公告正文').fill('新入口上线')
  await dialog.screenshot({ path: info.outputPath('notice-editor.png'), animations: 'disabled' })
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
  // 停用项不可见，新入口按保存顺序滚动到可视区后加载。
  const codes = page.locator('.qr-rail')
  await expect(codes.locator('h3')).toHaveText(['盘觅社区', '盘觅公众号', '新入口'])
  await codes.locator('figure').last().scrollIntoViewIfNeeded()
  await expect(page.getByRole('img', { name: '新入口' })).toHaveAttribute(
    'src',
    '/api/qr-images/uploaded.png',
  )
  await page.getByText('关于我们', { exact: true }).click()
  await dialog.getByText('本周更新').click()
  await expect(dialog).toContainText('新入口上线')
  expect(calls.some((c) => c.includes('/read'))).toBe(false)
})

test('浏览器返回时取消离开，保留公告草稿和焦点所在页面', async ({ page, calls }) => {
  await page.route('/api/admin/users*', (r) => r.fulfill({ json: { items: [] } }))
  const { admin, state } = await fixture(page, 1)
  await admin()
  await page.goto('/admin/site')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const goTo = async (tab: string) => {
    if (page.viewportSize()!.width <= 720) await button('管理栏目').click()
    await page.locator(`#admin-links a[href="/admin/${tab}"]`).click()
    await expect(page).toHaveURL('/admin/' + tab)
  }
  await goTo('users')
  await goTo('site')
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

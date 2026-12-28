import { selectScan } from '../fixtures/fields'
import { choose } from '../fixtures/fields'
import { test, expect } from '../fixtures/portal'

test('余额不足去签到、兑换并返回，单击解锁后从个人中心复看', async ({ page, calls }, info) => {
  // 模拟手机通过局域网 HTTP 预览，验证签到、兑换、解锁和举报组件。
  await page.addInitScript(() => Object.defineProperty(crypto, 'randomUUID', { value: undefined }))
  await page.goto('/resource/low')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('登录后查看链接').click()
  await selectScan(page)
  await button('去赚积分').click()
  await expect(page.locator('.balance-value')).toHaveText('0')
  await expect(page.locator('.account')).not.toContainText('用户 ID')
  await expect(page.locator('.account')).not.toContainText('test-reader')
  await expect(page.getByText('还没有解锁过资源', { exact: false })).toBeVisible()
  if ([375, 1440].includes(page.viewportSize()!.width)) {
    await page.screenshot({ path: info.outputPath('account.png') })
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await button('积分流水').click()
  await expect(page.getByText('暂无积分流水')).toBeVisible()
  await page.getByRole('button', { name: /每日签到/ }).click()
  await expect(page.locator('.account-row b')).toHaveText('+1')
  const redeem = button('输入兑换码')
  await page.mouse.move(0, 0)
  const surface = await redeem.evaluate((el) => getComputedStyle(el).backgroundColor)
  await redeem.hover()
  await expect(redeem).toHaveCSS('filter', 'brightness(0.95)')
  await expect(redeem).toHaveCSS('box-shadow', 'none')
  await expect(redeem).toHaveCSS('background-color', surface)
  await redeem.click()
  await expect(redeem).toHaveCSS('outline-style', 'none')
  const dialog = page.getByRole('dialog')
  const field = dialog.getByLabel('兑换码')
  await expect(field).toBeFocused()
  const close = dialog.getByRole('button', { name: '关闭', exact: true })
  await close.hover()
  await expect(close).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(close).toHaveCSS('box-shadow', 'none')
  await expect(field).toBeFocused()
  await expect(field).toHaveCSS('outline-style', 'none')
  await page.keyboard.press('Tab')
  const cancel = dialog.getByRole('button', { name: '取消' })
  await expect(cancel).toBeFocused()
  await expect(cancel).not.toHaveCSS('box-shadow', 'none')
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await button('兑换积分').click()
  await expect(dialog.getByRole('alert')).toHaveText('请输入兑换码')
  await expect(dialog.locator('label')).toHaveCount(0)
  expect(
    await dialog.getByRole('alert').evaluate((el) => getComputedStyle(el, '::before').content),
  ).toBe('none')
  await page
    .locator('dialog.entry-dialog[open]')
    .screenshot({ path: info.outputPath('redeem.png'), animations: 'disabled' })
  await expect(field).toBeFocused()
  await field.fill('OLD')
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await button('兑换积分').click()
  await expect(dialog.getByRole('alert')).toHaveText('兑换码已过期')
  await dialog.getByLabel('兑换码').fill('DEMO')
  await button('兑换积分').click()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.balance-value')).toHaveText('4')
  await expect(page.locator('.account-row b')).toHaveText(['+3', '+1'])
  await button('返回查看详情').click()
  await expect(page).toHaveURL(/resource\/low$/)
  const charges = () => calls.filter((key) => key === 'POST /resource/low/unlock')
  expect(charges()).toHaveLength(0)
  await button('立即解锁').click()
  await expect(page.getByRole('link', { name: /^打开(测试)?网盘$/ })).toHaveAttribute(
    'href',
    'https://example.org/sample',
  )
  await expect(page.locator('.shared-link')).not.toContainText('https://example.org/sample')
  await page.getByRole('navigation').getByText('个人中心').click()
  await page.getByLabel('搜索已解锁资源').fill('星空')
  await expect(page).toHaveURL(/keyword=/)
  if (page.viewportSize()!.width <= 720) {
    await page.locator('.unlocked-row').click({ position: { x: 24, y: 24 } })
  } else {
    await button('查看详情').click()
  }
  await expect(page.getByRole('link', { name: /^打开(测试)?网盘$/ })).toHaveAttribute(
    'href',
    'https://example.org/sample',
  )
  await expect(page.locator('.shared-link')).not.toContainText('https://example.org/sample')
  await button('返回已解锁资源').click()
  await expect(page.getByLabel('搜索已解锁资源')).toHaveValue('星空')
  expect(charges()).toHaveLength(1)
})

test('暗色主题下管理收藏、提交工具、访问设置并退出', async ({ page, calls }, info) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/points?tab=favorites')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('登录查看个人中心').click()
  await selectScan(page)
  await expect(page.getByRole('link', { name: '图像编辑' })).toBeVisible()
  const submissions = button('我提交的工具')
  await submissions.hover()
  await expect(submissions).not.toHaveCSS('box-shadow', /inset/)
  await page.mouse.down()
  await expect(submissions).toHaveCSS('background-image', 'none')
  await page.mouse.move(0, 0)
  await page.mouse.up()
  await button('取消收藏').click()
  await expect(page.getByText('还没有收藏工具', { exact: false })).toBeVisible()
  await button('提交工具').click()
  await page
    .locator('dialog.entry-dialog[open]')
    .screenshot({ path: info.outputPath('empty.png'), animations: 'disabled' })
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('工具名称').fill('配色板')
  await dialog.getByLabel('工具网址').fill('https://example.test/colors')
  await choose(page, '分类', 'design')
  await dialog.getByLabel('简介').fill('提取图片颜色')
  await dialog.getByLabel('标签').fill('设计，配色')
  await button('提交审核').click()
  await expect(page).toHaveURL(/tab=submissions/)
  await expect(page.locator('.submission')).toContainText('待审核')
  expect(calls.filter((key) => key === 'POST /tools')).toHaveLength(1)
  await button('设置').click()
  await page.locator('.account-settings').getByText('关于我们').click()
  await expect(dialog).toContainText('关于盘觅')
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(page.locator('.account-identity strong')).toHaveText('读者')
  await button('退出登录').click()
  await button('取消').click()
  expect(calls).not.toContain('POST /auth/logout')
  await button('退出登录').click()
  await button('确认退出').click()
  await expect(button('登录查看个人中心')).toBeVisible()
  await expect(page.locator('.balance-value')).toHaveCount(0)
})

test('个人中心切换栏目、加载和空列表时保持相同的上间距', async ({ page, calls }) => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/tools/favorites', async (route) => {
    await pending
    await route.fulfill({ json: { items: [] } })
  })
  await page.goto('/points?tab=favorites')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const checkGap = async (key: string) => {
    const first = page.locator(`.account-content[data-section="${key}"] > :visible`).first()
    await expect(first).toBeVisible()
    const gap = await first.evaluate(
      (el) =>
        el.getBoundingClientRect().top -
        document.querySelector('.account-tabs')!.getBoundingClientRect().bottom,
    )
    expect(Math.round(gap)).toBe(page.viewportSize()!.width <= 720 ? 16 : 20)
  }
  await button('登录查看个人中心').click()
  await selectScan(page)
  try {
    await expect(page.locator('.account-content .brand-loading')).toBeVisible()
    await checkGap('favorites')
  } finally {
    release()
  }
  await expect(page.getByText('还没有收藏工具', { exact: false })).toBeVisible()
  await checkGap('favorites')
  for (const [label, key] of [
    ['已解锁资源', 'unlocked'],
    ['积分流水', 'transactions'],
    ['我提交的工具', 'submissions'],
    ['设置', 'settings'],
  ]) {
    await button(label).click()
    await checkGap(key)
  }
  expect(calls.some((key) => key.startsWith('POST /tools'))).toBe(false)
})

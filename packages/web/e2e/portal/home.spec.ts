import { test, expect, config } from '../fixtures/portal'
test('首页探索、问答、赞助原图与搜索示例', async ({ page, calls, viewport }, info) => {
  const width = viewport!.width
  const photos: string[] = []
  page.on('request', (req) => {
    if (/(wechat|alipay).*\.jpg/.test(req.url())) photos.push(req.url())
  })
  await page.route('**/api/config/public', (r) =>
    r.fulfill({
      json: {
        ...config,
        site: {
          ...config.site,
          firstVisitTip: '',
          feedbackTarget: 'help@example.test',
          disclaimer: '信息来自公开渠道，本站不存储文件，不保证链接有效性。',
        },
      },
    }),
  )
  await page.route('**/api/search/hot-keywords*', (r) =>
    r.fulfill({
      json: {
        items: [
          '摄影入门',
          '英语听力',
          '设计素材',
          '考研资料',
          'Python',
          '手帐模板',
          '古典音乐',
          '面试题',
          '绘画教程',
        ],
      },
    }),
  )
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: 'GitHub 榜单' })).toHaveAttribute('href', '/github')
  await expect(page.locator('.words button')).toHaveCount(9)
  await page.evaluate(() => document.fonts.ready)
  const capture = async (name: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if ([375, 1440].includes(width))
      await page.screenshot({
        path: info.outputPath(name + '-' + width + '.png'),
        fullPage: width === 1440,
        animations: 'disabled',
      })
  }
  await capture('landing')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await capture('night')
  await expect(page.locator('.faq details')).toHaveCount(6)
  const q = page.locator('.faq details').filter({ hasText: '如何获取积分' })
  await q.locator('summary').click()
  await expect(q.locator('p')).toContainText('可得 3 积分')
  await page.locator('.explore').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  if (width === 375) {
    await expect(page.locator('.back-top')).not.toBeInViewport()
    await page.screenshot({ path: info.outputPath('faq-375.png'), animations: 'disabled' })
  }
  await page.emulateMedia({ colorScheme: 'light' })
  const support = footer.getByRole('button', { name: '自愿赞助' })
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(support).toBeInViewport({ ratio: 0.99 })
  await expect(page.getByRole('button', { name: '回到顶部' })).toBeInViewport({ ratio: 0.99 })
  const clear = await footer.locator('.footnote p').evaluate((text) => {
    const rect = text.getBoundingClientRect()
    const back = document.querySelector('.back-top')!.getBoundingClientRect()
    return rect.right <= back.left || rect.bottom <= back.top || rect.top >= back.bottom
  })
  expect(clear).toBeTruthy()
  if ([375, 1440].includes(width))
    await page.screenshot({ path: info.outputPath('footer-' + width + '.png'), animations: 'disabled' })
  expect(photos).toHaveLength(0)
  await support.click()
  const modal = page.getByRole('dialog', { name: '支持盘觅' })
  const tops: number[] = []
  for (const label of ['微信支付', '支付宝']) {
    await modal.getByRole('button', { name: label }).click()
    const img = modal.getByRole('img', { name: label + '收款码' })
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(700)
    await expect(img).toBeInViewport({ ratio: 0.99 })
    tops.push((await modal.boundingBox())!.y)
    await expect(modal.getByRole('link', { name: '保存收款码' })).toHaveAttribute(
      'href',
      (await img.getAttribute('src'))!,
    )
  }
  expect(tops[0]).toBe(tops[1])
  expect(photos).toHaveLength(2)
  await page.keyboard.press('Escape')
  await expect(support).toBeFocused()
  await expect(q.locator('p')).toBeVisible()
  await expect(footer.getByRole('link', { name: '全部问答' })).toHaveAttribute('href', '/faq')
  await page.locator('.explore .start').click()
  if ([375, 1440].includes(width))
    await page.screenshot({ path: info.outputPath('tips-' + width + '.png'), animations: 'disabled' })
  const tips = page.getByRole('dialog', { name: '搜索技巧' })
  await tips.getByRole('button', { name: '设计素材' }).click()
  await expect(tips.getByRole('button', { name: /线性图标 SVG/ })).toBeVisible()
  await tips.getByRole('button', { name: '办公模板' }).click()
  await expect(tips.getByRole('button', { name: /工作汇报 PPT/ })).toBeVisible()
  await tips.getByRole('button', { name: '学习教程' }).click()
  await tips.getByRole('button', { name: /查软件教程/ }).click()
  await expect(page.getByRole('combobox', { name: '搜索资料' })).toHaveValue('Blender 教程')
  expect(calls.filter((x) => x.includes('POST'))).toEqual([])
})
test('无榜单时仍可保存收款码并关闭弹窗', async ({ page, calls, viewport }) => {
  await page.setViewportSize({ width: viewport!.width, height: viewport!.width <= 375 ? 568 : 720 })
  await page.route('**/api/config/public', (r) =>
    r.fulfill({ json: { ...config, tools: { ...config.tools, githubBoards: [] } } }),
  )
  await page.goto('/')
  await expect(page.locator('.hot')).toBeVisible()
  await expect(page.locator('a[href="/github"]')).toHaveCount(0)
  await page.getByRole('button', { name: '自愿赞助' }).click()
  const dialog = page.getByRole('dialog', { name: '支持盘觅' })
  await expect(dialog.getByRole('img')).toBeInViewport({ ratio: 0.99 })
  const save = dialog.getByRole('link', { name: '保存收款码' })
  await save.scrollIntoViewIfNeeded()
  await expect(save).toBeInViewport({ ratio: 0.99 })
  await dialog.getByRole('button', { name: '关闭' }).click()
  await expect(dialog).toHaveCount(0)
  await page.getByRole('contentinfo').getByRole('link', { name: '全部问答' }).click()
  await expect(page.locator('.topic details')).toHaveCount(21)
  await page.getByRole('button', { name: /工具与榜单/ }).click()
  const questions = page.locator('.topic details').filter({ hasText: '如何向盘觅提交工具' })
  await questions.locator('summary').click()
  await questions.getByRole('link', { name: '去工具库' }).click()
  await expect(questions).toHaveCount(0)
  await expect(page).toHaveURL(/\/tools$/)
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual([])
})

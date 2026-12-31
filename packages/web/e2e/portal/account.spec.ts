import { selectScan } from '../fixtures/fields'
import { choose } from '../fixtures/fields'
import { test, expect } from '../fixtures/portal'
import { expectLinkHover } from '../fixtures/linkAction'

test('余额不足去签到、兑换并返回，单击解锁后从个人中心复看', async ({ page, calls }, info) => {
  // 模拟手机通过局域网 HTTP 预览，验证签到、兑换、解锁和举报组件。
  await page.addInitScript(() => Object.defineProperty(crypto, 'randomUUID', { value: undefined }))
  await page.goto('/resource/low')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('登录后查看链接').click()
  await selectScan(page)
  await page.getByRole('link', { name: '去赚积分', exact: true }).click()
  await expect(page.locator('.balance-value')).toHaveText('0')
  await expect(page.locator('.account')).not.toContainText('用户 ID')
  await expect(page.locator('.account')).not.toContainText('test-reader')
  const phone = page.viewportSize()!.width <= 720
  if (phone) await button('已解锁资源').click()
  await expect(page.getByText('还没有解锁过资源', { exact: false })).toBeVisible()
  await expect(button('返回查看详情')).toHaveCount(0)
  await expect(page.getByLabel('搜索已解锁资源')).toHaveCount(0)
  await expect(page.getByRole('link', { name: '去搜索', exact: true })).toHaveAttribute('href', '/')
  const empty = page.locator('.account-content .record-footer')
  expect((await empty.boundingBox())!.height).toBeLessThanOrEqual(210)
  if ([375, 1440].includes(page.viewportSize()!.width)) {
    await page.screenshot({ path: info.outputPath('account.png') })
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (phone) await button('返回个人中心').click()
  await button('积分流水').click()
  await expect(page.getByText('暂无积分流水')).toBeVisible()
  await page.getByRole('button', { name: /每日签到/ }).click()
  await expect(page.locator('.account-row b')).toHaveText('+1')
  const redeem = button('输入兑换码')
  await page.mouse.move(0, 0)
  const surface = await redeem.evaluate(async (el) => {
    await Promise.allSettled(el.getAnimations().map((animation) => animation.finished))
    return getComputedStyle(el).backgroundColor
  })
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
  if (phone) await button('返回个人中心').click()
  await page.goBack()
  await expect(page).toHaveURL(/resource\/low$/)
  const charges = () => calls.filter((key) => key === 'POST /resource/low/unlock')
  expect(charges()).toHaveLength(0)
  await button('解锁 · 1 积分').click()
  await expect(page.getByRole('link', { name: /^打开(测试)?网盘$/ })).toHaveAttribute(
    'href',
    'https://example.org/sample',
  )
  await expect(page.locator('.shared-link')).not.toContainText('https://example.org/sample')
  await page.getByRole('navigation').getByText('个人中心').click()
  if (phone) await button('已解锁资源').click()
  await page.getByLabel('搜索已解锁资源').fill('星空')
  await expect(page).toHaveURL(/keyword=/)
  if (page.viewportSize()!.width <= 720) {
    await page.locator('.unlocked-row').click({ position: { x: 24, y: 24 } })
  } else {
    await page.getByRole('link', { name: '查看详情', exact: true }).click()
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
  await page.goto('/account?tab=favorites')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('登录查看个人中心').click()
  await selectScan(page)
  await expect(page.getByRole('link', { name: '图像编辑' })).toBeVisible()
  const phone = page.viewportSize()!.width <= 720
  if (phone) await button('返回个人中心').click()
  const submissions = button('我提交的工具')
  await submissions.hover()
  await expect(submissions).not.toHaveCSS('box-shadow', /inset/)
  await page.mouse.down()
  await expect(submissions).toHaveCSS('background-image', 'none')
  await page.mouse.move(0, 0)
  await page.mouse.up()
  if (phone) await button('我的收藏（工具）').click()
  await button('取消收藏').click()
  await expect(page.getByText('还没有收藏工具', { exact: false })).toBeVisible()
  if (phone) await button('返回个人中心').click()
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
  if (phone) {
    await button('返回个人中心').click()
    await expect(page.locator('.account-identity strong')).toHaveText('读者')
  }
  await button('设置').click()
  await page.locator('.account-settings').getByText('关于我们').click()
  await expect(dialog).toContainText('关于盘觅')
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (!phone) await expect(page.locator('.account-identity strong')).toHaveText('读者')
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
  await page.goto('/account?tab=favorites')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const checkGap = async (key: string) => {
    const first = page.locator(`.account-content[data-section="${key}"] > :visible`).first()
    await expect(first).toBeVisible()
    if (page.viewportSize()!.width >= 981) {
      const side = (await page.locator('.account-side').boundingBox())!
      const wallet = (await page.locator('.balance-card').boundingBox())!
      const content = (await first.boundingBox())!
      expect(side.y).toBe(wallet.y)
      expect(wallet.x - side.x - side.width).toBeGreaterThanOrEqual(20)
      expect(content.y - wallet.y - wallet.height).toBeGreaterThanOrEqual(20)
      expect(content.x).toBeGreaterThanOrEqual(wallet.x)
      return
    }
    if (page.viewportSize()!.width <= 720) {
      const header = page.locator(key === 'transactions' ? '.balance-card' : '.account-heading')
      const bounds = (await header.boundingBox())!
      expect(Math.round((await first.boundingBox())!.y - bounds.y - bounds.height)).toBe(12)
      return
    }
    const gap = await first.evaluate(
      (el) =>
        el.getBoundingClientRect().top -
        document.querySelector('.account-tabs')!.getBoundingClientRect().bottom,
    )
    expect(Math.round(gap)).toBe(20)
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
    if (page.viewportSize()!.width <= 720) await button('返回个人中心').click()
    await button(label).click()
    await checkGap(key)
  }
  expect(calls.some((key) => key.startsWith('POST /tools'))).toBe(false)
})

test('兑换后余额刷新失败不重复兑换，回执保留至手动刷新成功', async ({ page, calls }) => {
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'test-reader', nickname: '读者', role: 'user' } }),
  )
  await page.goto('/account')
  await page.getByRole('button', { name: '输入兑换码' }).click()
  await page.getByRole('dialog').getByLabel('兑换码').fill('DEMO')
  await page.route(
    '**/api/points/balance',
    (r) => r.fulfill({ status: 503, json: { message: '服务暂时不可用' } }),
    { times: 1 },
  )
  await page.getByRole('button', { name: '兑换积分' }).click()
  const issue = page.locator('.balance-issue')
  await expect(issue.locator('.receipt')).toHaveText('兑换成功，+3 积分。')
  await expect(issue).toContainText('余额刷新失败，请刷新积分，无需再次提交。')
  expect(await issue.locator('.receipt').evaluate((node) => getComputedStyle(node).color)).not.toBe(
    await issue.evaluate((node) => getComputedStyle(node).color),
  )
  await expect(page.locator('.success-feedback')).toHaveCount(0)
  await page.getByRole('button', { name: '刷新积分' }).click()
  await expect(page.locator('.balance-value')).toHaveText('7')
  await expect(page.locator('.balance-issue')).toHaveCount(0)
  expect(calls.filter((x) => x === 'POST /points/redeem')).toHaveLength(1)
})

test('键盘平移后兑换弹窗完整可见，取消后签到回执不被草稿遮蔽', async ({ page, calls }) => {
  await page.goto('/resource/low')
  await page.getByRole('button', { name: '登录后查看链接' }).click()
  await selectScan(page)
  await page.getByRole('link', { name: '去赚积分' }).click()
  const redeem = page.getByRole('button', { name: '输入兑换码' })
  await redeem.click()
  const dialog = page.getByRole('dialog', { name: '输入兑换码' })
  await dialog.getByLabel('兑换码').fill('DRAFT')
  if (page.viewportSize()!.width <= 768) {
    await page.evaluate(() => {
      const viewport = window.visualViewport!
      Object.defineProperties(viewport, { height: { value: 245 }, offsetTop: { value: 135 } })
      viewport.dispatchEvent(new Event('resize'))
    })
    await expect
      .poll(async () => {
        const box = (await dialog.boundingBox())!
        return box.y >= 135 && box.y + box.height <= 380
      })
      .toBe(true)
  }
  await dialog.getByRole('button', { name: '取消' }).click()
  await page.route('**/api/points/balance', (r) => r.fulfill({ status: 503, json: {} }), { times: 1 })
  await page.getByRole('button', { name: /每日签到/ }).click()
  await expect(page.locator('.balance-issue .receipt')).toHaveText('今日已签到。')
  await page.getByRole('button', { name: '刷新积分' }).click()
  await expect(page.locator('.balance-value')).toHaveText('1')
  await redeem.click()
  await expect(dialog.getByLabel('兑换码')).toHaveValue('DRAFT')
  expect(calls.filter((key) => key === 'POST /points/signin')).toHaveLength(1)
  expect(calls).not.toContain('POST /points/redeem')
})

test('个人中心标签支持键盘循环，设置行高亮时两端留白且不跳动', async ({ page, calls }, info) => {
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'reader', nickname: '读者', role: 'user' } }),
  )
  await page.goto('/account?tab=settings')
  const phone = page.viewportSize()!.width <= 720
  if (phone) {
    await page.getByRole('button', { name: '返回个人中心' }).click()
    await page.getByRole('button', { name: '设置', exact: true }).focus()
  }
  const selected = page.locator(phone ? '.account-tab:focus' : '.account-tab[aria-pressed=true]')
  await expect(selected).toHaveAttribute('aria-label', '设置')
  await selected.press('ArrowRight')
  await expect(selected).toHaveAttribute('aria-label', '已解锁资源')
  await selected.press('ArrowLeft')
  await expect(selected).toHaveAttribute('aria-label', '设置')
  await expect(selected).toBeFocused()
  await selected.press('ArrowDown')
  await expect(selected).toHaveAttribute('aria-label', '已解锁资源')
  await selected.press('ArrowUp')
  await expect(selected).toHaveAttribute('aria-label', '设置')
  if (phone) await selected.press('Enter')
  await expect(page.locator('.settings-links')).toBeVisible()
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme })
    for (const row of await page
      .locator('.settings-links > button,.settings-links summary,.settings-links > a')
      .all()) {
      await row.scrollIntoViewIfNeeded()
      const before = await row.boundingBox()
      await row.hover()
      expect(await row.boundingBox()).toEqual(before)
      const padding = await row.evaluate((el) => {
        const rect = el.getBoundingClientRect(),
          icons = el.querySelectorAll('svg')
        return Math.min(
          icons[0].getBoundingClientRect().left - rect.left,
          rect.right - icons[1].getBoundingClientRect().right,
        )
      })
      expect(padding).toBeGreaterThanOrEqual(10)
      if (await row.evaluate((el) => el.tagName === 'BUTTON')) {
        await page.screenshot({
          path: info.outputPath('account-settings-' + theme + '.png'),
          animations: 'disabled',
        })
      }
    }
    await page.locator('.settings-links summary').click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  expect(calls).toContain('GET /config/public')
})

test('个人中心四类记录高亮均有留白，长内容不改变行宽', async ({ page, calls }, info) => {
  const createdAt = '2026-12-27T04:00:00Z'
  const longText = '在线文档格式转换和编辑工具'.repeat(5)
  const tool = {
    id: 'blue',
    name: '配色助手',
    url: 'https://example.test/design',
    category: 'design',
    tags: ['设计'],
    description: '从图片中提取配色，预览文字对比度。',
  }
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'reader', nickname: '测试读者', role: 'user' } }),
  )
  const lists: Record<string, unknown[]> = {
    'resources/unlocked': ['文字排版与配色指南', '产品设计参考手册', '摄影入门教程'].map((title, i) => ({
      id: String(i),
      title: i === 1 ? longText : title,
      source: '学习资料',
      type: 'pan',
      available: true,
      unlockedAt: createdAt,
    })),
    'tools/favorites': [tool, { ...tool, id: '2', name: longText }],
    'tools/mine': [
      { id: '1', revision: 1, approved: tool, visible: true, status: 'approved', createdAt },
      {
        id: '2',
        revision: 1,
        candidate: { ...tool, name: longText, category: longText },
        visible: false,
        status: 'pending',
        createdAt,
      },
    ],
    'points/transactions': [
      { id: '1', kind: 'signin', delta: 1, balance: 12, createdAt },
      { id: '2', kind: 'unlock', delta: -1, balance: 11, createdAt, note: longText },
      { id: '3', kind: 'redeem', delta: 12, balance: 12, createdAt },
    ],
  }
  for (const [path, items] of Object.entries(lists))
    await page.route('**/api/' + path + '*', (r) => r.fulfill({ json: { items } }))
  await page.emulateMedia({ colorScheme: page.viewportSize()!.width <= 375 ? 'dark' : 'light' })
  const phone = page.viewportSize()!.width <= 720
  if (phone) {
    await page.goto('/account')
    await expect(page.locator('.earn-actions .reward button')).toBeVisible()
    const actions = page.locator('.earn-actions button')
    expect(
      await actions.evaluateAll((buttons) =>
        buttons.every((el) => el.clientHeight >= 44 && el.scrollWidth <= el.clientWidth),
      ),
    ).toBe(true)
  }
  for (const tab of ['unlocked', 'transactions', 'favorites', 'submissions']) {
    await page.goto('/account?tab=' + tab)
    const row = page.locator('.account-content :is(.account-row,.tool-card)').first()
    if (phone) {
      await expect(page.locator('.account-heading')).toBeVisible()
      await expect(page.locator('.account-wallet')).toBeVisible({ visible: tab === 'transactions' })
    } else {
      await expect(page.locator('.earn-actions .reward button')).toBeVisible()
      expect(
        await page
          .locator('.earn-actions button')
          .evaluateAll((buttons) =>
            buttons.every(
              (el) =>
                parseFloat(getComputedStyle(el).paddingLeft) >= 8 && el.scrollWidth <= el.clientWidth,
            ),
          ),
      ).toBe(true)
    }
    await expect(row).toBeVisible()
    await row.scrollIntoViewIfNeeded()
    const before = await row.boundingBox()
    await row.hover()
    const [left, right, overflow] = await row.evaluate((el) => {
      const style = getComputedStyle(el)
      return [
        parseFloat(style.paddingLeft),
        parseFloat(style.paddingRight),
        document.documentElement.scrollWidth - innerWidth,
      ]
    })
    expect(Math.min(left, right)).toBeGreaterThanOrEqual(12)
    expect(overflow).toBeLessThanOrEqual(0)
    expect(await row.boundingBox()).toEqual(before)
    if (tab !== 'favorites') {
      const longRow = page.locator('.account-row').nth(1)
      const fields = longRow.locator('.record-text').filter({ hasText: longText })
      await expect(fields).toHaveCount(tab === 'submissions' ? 2 : 1)
      for (const field of await fields.all()) {
        await expect(field).toHaveAttribute('title', longText)
        await expect(field).toHaveCSS('text-overflow', 'ellipsis')
        await expect(field).toHaveCSS('white-space', 'nowrap')
        expect(await field.evaluate((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth)).toBe(
          true,
        )
      }
      if (tab !== 'transactions') expect((await longRow.boundingBox())!.height).toBe(before!.height)
    }
    if (tab === 'transactions') {
      await expect(row).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await expect(row.locator('button, a')).toHaveCount(0)
    }
    if (tab === 'favorites') {
      const title = page.locator('.account-content .tool-name').nth(1)
      await expect(title).toHaveCSS('text-overflow', 'ellipsis')
      await expect(title).toHaveCSS('white-space', 'nowrap')
      expect(await title.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
      await expectLinkHover(row.locator('.more'))
    }
    if (tab === 'submissions') {
      await expectLinkHover(row.locator('.link'))
      await expectLinkHover(row.locator('.remove-submission'))
    }
    if ([1440, 375, 320].includes(page.viewportSize()!.width))
      await page.screenshot({ path: info.outputPath('account-' + tab + '.png'), animations: 'disabled' })
  }
  expect(calls).toContain('GET /config/public')
})

test('首次切换个人中心和工具库记录时不改变滚动位置，页脚不闪入', async ({ page, calls, viewport }) => {
  const items = Array.from({ length: 20 }, (_, i) => ({
    id: String(i),
    name: '工具 ' + i,
    url: 'https://example.org/' + i,
    tags: [],
    category: 'design',
  }))
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'reader', nickname: '读者', role: 'user' } }),
  )
  await page.route('**/api/tools/favorites*', (r) => r.fulfill({ json: { items } }))
  let release!: () => void
  let pending: Promise<void>
  await page.route('**/api/tools/mine*', async (r) => {
    await pending
    await r.fulfill({
      json: {
        items: items.map((item) => ({
          id: item.id,
          approved: item,
          status: 'approved',
          visible: true,
          createdAt: '2026-12-27T04:00:00Z',
        })),
      },
    })
  })
  for (const account of [true, false]) {
    pending = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.goto(account ? '/account?tab=favorites' : '/tools')
    if (!account) await page.getByRole('button', { name: '我的收藏', exact: true }).click()
    await expect(page.locator('.account-content .tool-card')).toHaveCount(20)
    if (account && viewport!.width <= 720) {
      await page.getByRole('button', { name: '返回个人中心' }).click()
      try {
        await page.getByRole('button', { name: '我提交的工具' }).click()
        await expect(page.locator('.account-content .brand-loading')).toBeInViewport()
        await expect(page.locator('.account-heading')).toBeInViewport()
      } finally {
        release()
      }
      await expect(page.locator('.submission')).toHaveCount(20)
      await expect(page.locator('.submission').first()).toBeInViewport()
      continue
    }
    const tabs = page.locator(account ? '.account-tabs' : '.library-tabs')
    const position = () =>
      tabs.evaluate((el) => [
        window.scrollY,
        el.getBoundingClientRect().top,
        el.getBoundingClientRect().left,
      ])
    await page.evaluate(
      (y) => window.scrollTo({ top: y, behavior: 'instant' }),
      account && viewport!.width >= 981 ? 460 : 60,
    )
    const before = await position()
    try {
      await tabs
        .getByRole('button', { name: account ? '我提交的工具' : '我的投稿', exact: true })
        .click()
      await expect(page.locator('.account-content .brand-loading')).toBeInViewport()
      expect(await position()).toEqual(before)
      await expect(page.locator('.footer')).not.toBeInViewport()
    } finally {
      release()
    }
    await expect(page.locator('.submission')).toHaveCount(20)
    expect(await position()).toEqual(before)
  }
  expect(calls).toContain('GET /config/public')
})

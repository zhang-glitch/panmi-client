import { choose } from '../fixtures/fields'
import { readFile } from 'node:fs/promises'
import { test, expect, config } from '../fixtures/portal'
import { repo, sheet } from '../../tests/fixtures/ranking'

test('榜单操作按钮悬停轻微变暗且没有描边，松开恢复原色', async ({ page, calls }) => {
  await page.goto('/github?view=list')
  await expect.poll(() => calls).toContain('GET /github/rankings/weekly/results')
  const mobile = page.viewportSize()!.width <= 720
  const current = page.locator('.boards button[aria-pressed="true"]')
  await expect(current).toHaveCSS('height', mobile ? '32px' : '40px')
  await expect(current).toHaveCSS('font-size', mobile ? '13px' : '14px')
  await expect(current).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.locator('.boards')).toHaveCSS('gap', mobile ? '3px' : '8px')
  if (page.viewportSize()!.width <= 900) await page.getByRole('button', { name: '榜单筛选' }).click()
  await page.addStyleTag({ content: 'button { transition: none !important }' })
  for (const name of ['海报', '列表']) {
    const tab = page.getByRole('button', { name, exact: true })
    await tab.hover()
    await expect(tab).not.toHaveCSS('box-shadow', /inset/)
    await page.mouse.down()
    await expect(tab).toHaveCSS('background-image', 'none')
    await page.mouse.move(0, 0)
    await page.mouse.up()
  }
  for (const name of ['保存 PNG', '复制文案']) {
    const button = page.getByRole('button', { name, exact: true })
    await expect(button).toBeEnabled()
    const appearance = () =>
      button.evaluate((el) => {
        const { color, backgroundColor, backgroundImage, filter } = getComputedStyle(el)
        return { color, backgroundColor, backgroundImage, filter }
      })
    const initial = await appearance()
    await button.hover()
    const hovered = await appearance()
    expect(hovered).toEqual({ ...initial, filter: 'brightness(0.95)' })
    await expect(button).not.toHaveCSS('box-shadow', /inset/)
    await page.mouse.down()
    await expect(button).toHaveCSS('filter', 'brightness(0.9)')
    await page.mouse.move(0, 0)
    await page.mouse.up()
    expect(await appearance()).toEqual(initial)
  }
})

test('切换模板保留容器底色，悬停、按下和点击后按钮不再叠加底色', async ({ page, calls }) => {
  await page.goto('/github?view=poster')
  await expect.poll(() => calls).toContain('GET /github/rankings/weekly/results')
  // 榜单数据到位后才渲染模板切换，先等海报画布出现。
  await expect(page.locator('.poster canvas')).toBeVisible()
  if (page.viewportSize()!.width <= 900) await page.getByRole('button', { name: /筛选与模板/ }).click()
  const backgrounds = () =>
    page
      .locator('.steps')
      .evaluate((el) =>
        [el, ...el.querySelectorAll('button')].map((node) => getComputedStyle(node).backgroundColor),
      )
  // 外层保留常态底色，两个箭头按钮始终透明。
  const tint = await backgrounds()
  expect(tint[0]).not.toBe('rgba(0, 0, 0, 0)')
  const clear = [tint[0], 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']
  const next = page.getByRole('button', { name: '下一个模板' })
  expect(await backgrounds()).toEqual(clear)
  await next.hover()
  await page.mouse.down()
  expect(await backgrounds()).toEqual(clear)
  await page.mouse.up()
  await next.click()
  expect(await backgrounds()).toEqual(clear)
  await page.mouse.move(0, 0)
  expect(await backgrounds()).toEqual(clear)
})

test('双位排名保持单行，长简介不挤偏头像与仓库名', async ({ page, calls }) => {
  const items = Array.from({ length: 10 }, (_, i) => ({
    ...repo,
    avatarUrl: null,
    name: i === 9 ? 'long-project-name-'.repeat(6) : 'project-' + i,
    url: repo.url + i,
    usage: i === 9 ? 'Build and deploy intelligent agents. '.repeat(5) : '简介',
    forks: 45779 - i,
  }))
  await page.route('**/api/github/rankings/dev/results*', (route) =>
    route.fulfill({ json: { ...sheet, id: 'dev', items } }),
  )
  await page.goto('/github?board=dev&view=list&mode=fork')
  const rows = page.locator('li.content-card a')
  await expect(rows.last().locator('strong')).toHaveText('10')
  const [nine, ten] = await rows.evaluateAll((links) =>
    links.slice(-2).map((link) => {
      const [rank, avatar, title] = link.children
      const range = document.createRange()
      range.selectNodeContents(rank)
      return {
        height: link.getBoundingClientRect().height,
        lines: range.getClientRects().length,
        avatar: avatar.getBoundingClientRect().left,
        title: title.getBoundingClientRect().left,
        overflow: link.scrollWidth > link.clientWidth,
      }
    }),
  )
  expect(ten.lines).toBe(1)
  expect(ten.overflow).toBe(false)
  expect(ten.avatar).toBe(nine.avatar)
  expect(ten.title).toBe(nine.title)
  const lines = await rows.locator('.repo-summary').evaluateAll((els) =>
    els.slice(-2).map((el) => {
      const line = parseFloat(getComputedStyle(el).lineHeight)
      return Math.round(el.getBoundingClientRect().height / line)
    }),
  )
  expect(lines).toEqual([1, 2])
  expect(ten.height).toBeGreaterThan(nine.height)
  await expect(rows.last().locator('.repo-name')).toHaveAttribute(
    'title',
    repo.owner + '/' + items[9].name,
  )
  await expect(rows.last().locator('.repo-summary')).toHaveAttribute('title', items[9].usage)
  expect(calls).toContain('GET /config/public')
})

test('趋势与搜索按模式展示，视图和个人模板共享结果，下载高清海报', async ({ page, calls }, info) => {
  await page.goto('/github?view=list')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(page.locator('li.content-card').first()).toContainText('+7')
  if (page.viewportSize()!.width <= 900) {
    await expect(page.locator('#rank-settings')).toBeHidden()
    await button('榜单筛选').click()
  }
  if (page.viewportSize()!.width > 720) {
    const labels = page.locator('.filters > div > span')
    await expect(labels).toHaveText(['统计周期', '编程语言'])
    for (const label of await labels.all()) {
      const width = await label.evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return range.getBoundingClientRect().width
      })
      expect(width).toBeLessThan(60)
    }
  }
  await choose(page, '编程语言', 'go')
  await expect(page).toHaveURL(/language=go/)
  await expect(page.locator('nav a[href^="/github"]:visible')).toHaveAttribute('href', /language=go/)
  await expect(page.getByText('查询 API')).toHaveCount(0)
  if (!(await button('开发工具榜').isVisible()))
    await page.getByRole('button', { name: /全部榜单/ }).click()
  await button('开发工具榜').click()
  await choose(page, '排行方式', 'fork')
  await expect(page.locator('li.content-card').first()).toContainText(/31\s*Fork 数/)
  const details = page.locator('.rank-info summary')
  await details.click()
  await expect(page.getByText('查询 API')).toBeVisible()
  await expect(page.getByText('查询 API')).toHaveAttribute('target', '_blank')
  await expect(page.getByText('查询 API')).toHaveAttribute('href', /C%2B%2B/)
  await details.click()
  await expect(page.getByText('查询 API')).toBeHidden()
  await expect(page.getByLabel('海报模板')).toHaveCount(0)
  await button('海报').click()
  const before = calls.length
  const hotspot = page.locator('.poster a').first()
  await hotspot.hover()
  await expect(hotspot).not.toHaveAttribute('title')
  await expect(hotspot).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(hotspot).toHaveCSS('outline-style', 'none')
  await button('下一个模板').click()
  await expect(button('恢复默认')).toBeVisible()
  await button('上一个模板').click()
  await expect(button('恢复默认')).toHaveCount(0)
  await choose(page, '海报模板', 'forest')
  await expect(page.locator('.poster canvas')).toHaveAttribute('height', '3690')
  await expect(page.locator('.poster canvas')).toHaveAttribute('width', '1620')
  const width = page.viewportSize()!.width
  for (const target of width === 980 ? [900, 901, 980] : [width]) {
    await page.setViewportSize({ width: target, height: 850 })
    const poster = (await page.locator('.poster').boundingBox())!
    const actions = (await page.locator('.rank-info .exports').boundingBox())!
    if (target > 900) expect(actions.x).toBeGreaterThan(poster.x + poster.width)
    else if (target <= 720) expect(actions.y).toBeGreaterThan(poster.y + poster.height)
    else expect(actions.y + actions.height).toBeLessThan(poster.y)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if ([375, 1440].includes(page.viewportSize()!.width))
    await page.screenshot({
      path: info.outputPath('github.png'),
      fullPage: page.viewportSize()!.width === 1440,
    })
  const download = page.waitForEvent('download')
  await button('保存 PNG').click()
  const file = await download
  expect(file.suggestedFilename()).toContain('林间阅读')
  const png = await readFile(await file.path())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1620, 3690])
  if (width <= 900) {
    await button('筛选与模板').click()
    await expect(page.locator('#rank-settings')).toBeHidden()
    await button('筛选与模板').click()
  }
  await button('恢复默认').click()
  await expect(page.locator('.poster canvas')).toHaveAttribute('height', '3570')
  expect(calls).toHaveLength(before)
})

test('请求和绘制期间同一个 Logo 原位显示，画布完成后才允许导出', async ({ page, calls }) => {
  let releaseData!: () => void
  let releaseArt!: () => void
  const data = new Promise<void>((resolve) => {
    releaseData = resolve
  })
  const art = new Promise<void>((resolve) => {
    releaseArt = resolve
  })
  await page.route('**/api/github/rankings/weekly/results*', async (route) => {
    await data
    await route.fallback()
  })
  await page.route('**/ranking-art/github-ink.png*', async (route) => {
    await art
    await route.fallback()
  })
  await page.goto('/github', { waitUntil: 'domcontentloaded' })
  const logo = page.locator('.github .brand-loading')
  await expect(logo).toHaveCount(1)
  const first = await logo.elementHandle()
  const position = await logo.boundingBox()
  releaseData()
  await expect(page.locator('.poster')).toBeAttached()
  await expect(page.locator('.poster')).toBeHidden()
  await expect(logo).toHaveCount(1)
  expect(await logo.evaluate((el, original) => el === original, first)).toBe(true)
  expect(await logo.boundingBox()).toEqual(position)
  await expect(page.locator('.rank-info')).toBeHidden()
  releaseArt()
  await expect(page.locator('.poster canvas')).toBeVisible()
  await expect(logo).toHaveCount(0)
  await expect(page.getByRole('button', { name: '保存 PNG' })).toBeEnabled()
  expect(calls).toContain('GET /github/rankings/weekly/results')
})

test('手机榜单单行横滑，长列表中途切换视图和筛选，导出紧跟结果', async ({ page, calls }, info) => {
  test.skip(page.viewportSize()!.width > 720)
  await page.route('**/api/config/public', (route) =>
    route.fulfill({
      json: {
        ...config,
        tools: {
          ...config.tools,
          githubBoards: ['趋势榜', '综合榜', '开发工具榜', '本周新秀', '开源精选'].map((name, i) => ({
            id: i === 0 ? 'weekly' : i === 4 ? 'dev' : 'board' + i,
            name,
            source: i === 0 ? 'trending' : 'search',
            template: 'launch',
          })),
        },
      },
    }),
  )
  await page.route('**/api/github/rankings/weekly/results*', (route) =>
    route.fulfill({
      json: {
        ...sheet,
        name: '趋势榜',
        items: Array.from({ length: 10 }, (_, i) => ({
          ...repo,
          name: 'project-' + i,
          url: repo.url + i,
          usage: '用于移动端展示与交互回归测试的示例项目。',
        })),
      },
    }),
  )
  await page.goto('/github')
  const poster = page.locator('.poster canvas')
  await expect(poster).toBeVisible()
  const rail = page.locator('.boards')
  await expect(rail.locator('button:visible')).toHaveCount(5)
  await expect(rail).toHaveCSS('height', '44px')
  await expect(page.locator('.view-row')).toHaveCSS('height', '44px')
  await expect(page.locator('.switcher button').first()).toHaveCSS('height', '30px')
  const checkHit = async (selector: string) => {
    for (const active of await page.locator(selector).all()) {
      const inset = await active.evaluate((button) => {
        const r = button.getBoundingClientRect()
        return [-21, 21].every((dy) =>
          button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2 + dy)),
        )
      })
      expect(inset, selector).toBe(true)
    }
  }
  await checkHit('.boards .chip:first-child, .switcher .quiet')
  const check = async () => {
    const output = (await page.locator('.rank-output').boundingBox())!
    const buttons = page.locator('.exports button')
    await expect(buttons).toHaveCount(2)
    for (const button of await buttons.all()) {
      await expect(button).toBeVisible()
      const rect = (await button.boundingBox())!
      expect(rect.height).toBe(36)
      expect(rect.y).toBeGreaterThan(output.y + output.height)
    }
    expect(output.y).toBeLessThanOrEqual(170)
    const source = (await page.locator('.source summary').boundingBox())!
    expect(source.y).toBeGreaterThanOrEqual(output.y + output.height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await check()
  await page.screenshot({ path: info.outputPath('board-phone.png'), animations: 'disabled' })
  await page.locator('.all-boards').click()
  const popup = page.getByRole('dialog', { name: '全部榜单' })
  await expect(popup).toBeInViewport({ ratio: 1 })
  await expect(popup.getByRole('button', { pressed: true })).toHaveText('趋势榜')
  await page.screenshot({ path: info.outputPath('board-popup.png'), animations: 'disabled' })
  await popup.getByRole('button', { name: '关闭' }).click()
  await expect(popup).toHaveCount(0)
  const settings = page.getByRole('button', { name: '筛选与模板' })
  await settings.click()
  await expect(page.locator('.filters')).toHaveCSS('height', '44px')
  await expect(page.locator('.theme-picker')).toHaveCSS('height', '44px')
  await checkHit('#rank-settings .mobile-picker, .steps button')
  const valuesFit = () =>
    page
      .locator('#rank-settings .mobile-picker > span:last-of-type')
      .evaluateAll((values) => values.every((value) => value.scrollWidth <= value.clientWidth))
  expect(await valuesFit()).toBe(true)
  await page.screenshot({ path: info.outputPath('board-filters.png'), animations: 'disabled' })
  await choose(page, '编程语言', 'typescript')
  await expect(page.getByRole('button', { name: '编程语言，TypeScript' })).toBeVisible()
  expect(await valuesFit()).toBe(true)
  await page.getByRole('button', { name: '下一个模板' }).click()
  await page.getByRole('button', { name: '恢复默认' }).click()
  await settings.click()
  await page.getByRole('button', { name: '列表', exact: true }).click()
  await expect(page.locator('li.content-card').first()).toBeVisible()
  await check()
  await page.screenshot({ path: info.outputPath('board-list.png'), animations: 'disabled' })
  await page.locator('li.content-card').nth(7).scrollIntoViewIfNeeded()
  const filter = page.getByRole('button', { name: '榜单筛选' })
  await expect(filter).toBeInViewport({ ratio: 1 })
  await filter.click()
  await expect(page.locator('#rank-settings')).toBeInViewport({ ratio: 1 })
  await filter.click()
  await page.locator('li.content-card').nth(7).scrollIntoViewIfNeeded()
  const switcher = page.getByRole('button', { name: '海报', exact: true })
  await expect(switcher).toBeInViewport({ ratio: 1 })
  await switcher.click()
  await expect(poster).toBeVisible()
  await expect.poll(async () => (await poster.boundingBox())!.y).toBeGreaterThan(0)
  const copy = page.getByRole('button', { name: '复制文案' })
  // 视口包含固定底栏，元素进入视口并不代表手指能点到。模拟读到页尾。
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(copy).toBeInViewport({ ratio: 1 })
  const nav = (await page.locator('#bottom').boundingBox())!
  const rect = (await copy.boundingBox())!
  expect(rect.y + rect.height).toBeLessThanOrEqual(nav.y)
  await checkHit('.exports button, .source summary')
  await page.screenshot({ path: info.outputPath('board-actions.png'), animations: 'disabled' })
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => {} },
    }),
  )
  await copy.click()
  await expect(page.getByRole('button', { name: '复制文案，已复制' })).toBeVisible()
  expect(calls).toContain('GET /me')
})

test('手机全部榜单弹窗不挤动内容，选中后定位当前榜单', async ({ page, calls }, info) => {
  test.skip(page.viewportSize()!.width > 720)
  await page.route('**/api/config/public', (route) =>
    route.fulfill({
      json: {
        ...config,
        tools: {
          categories: [],
          suggestedTags: [],
          githubBoards: Array.from({ length: 5 }, (_, i) => ({
            id: i === 0 ? 'weekly' : i === 4 ? 'dev' : 'board' + i,
            name: '榜单' + i,
            source: i === 0 ? 'trending' : 'search',
            template: 'code',
          })),
        },
      },
    }),
  )
  await page.goto('/github?view=list')
  const toggle = page.locator('.all-boards')
  await expect(toggle).toBeVisible()
  expect(
    await toggle.evaluate((el) => {
      const box = el.getBoundingClientRect()
      const icon = el.querySelector('svg')!.getBoundingClientRect()
      return Math.abs(box.y + box.height / 2 - icon.y - icon.height / 2)
    }),
  ).toBeLessThan(1)
  const output = page.locator('.rank-output')
  const before = (await output.boundingBox())!.y
  await toggle.click()
  const panel = page.getByRole('dialog', { name: '全部榜单' })
  await expect(panel).toBeVisible()
  const activeBoard = panel.locator('[aria-pressed="true"]')
  await expect(activeBoard).toHaveCount(1)
  await expect(panel.locator('[aria-pressed] svg')).toHaveCount(0)
  await expect(activeBoard).toHaveCSS('box-shadow', /inset/)
  await expect(activeBoard).toHaveCSS('font-size', '14px')
  expect((await output.boundingBox())!.y).toBe(before)
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await toggle.click()
  await panel.getByRole('button', { name: '榜单4', exact: true }).click()
  await expect(panel).toHaveCount(0)
  const last = page.locator('.boards').getByRole('button', { name: '榜单4', exact: true })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(last).toHaveAttribute('aria-pressed', 'true')
  await expect(last).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: '榜单筛选' }).click()
  await expect(page.locator('.filters')).toHaveCSS('height', '44px')
  await expect(page.locator('.filters .mobile-picker')).toHaveCount(2)
  await expect(page.locator('li.content-card').first()).toBeVisible()
  await page.screenshot({ path: info.outputPath('board-period.png'), animations: 'disabled' })
  await choose(page, '排行方式', 'active')
  await choose(page, '统计周期', 'day1')
  await expect(page.getByRole('button', { name: '统计周期，近 24 小时' })).toBeVisible()
  expect(
    await page
      .locator('.filters .mobile-picker span')
      .last()
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true)
  await choose(page, '排行方式', 'total')
  await expect(page.locator('.filters .mobile-picker')).toHaveCount(1)
  await expect.poll(() => calls).toContain('GET /github/rankings/dev/results')
})

test('缺图时保留预览和下载，跨页面返回复用画布和榜单请求', async ({ page, calls }, info) => {
  let artRequests = 0
  await page.route('**/ranking-art/**', (route) => {
    artRequests++
    return route.fulfill({ status: 404, body: '' })
  })
  await page.goto('/github')
  const canvas = page.locator('.poster canvas')
  await expect(canvas).toBeVisible()
  const original = await canvas.elementHandle()
  await expect(page.locator('.poster a')).toHaveCount(3)
  if (page.viewportSize()!.width <= 900) await page.getByRole('button', { name: '筛选与模板' }).click()
  await expect(page.locator('.swatch')).toBeVisible()
  await expect(page.locator('.swatch img')).toBeHidden()
  await page.screenshot({ path: info.outputPath('no-art.png') })
  const count = artRequests
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '保存 PNG' }).click()
  const bytes = await readFile(await (await download).path())
  expect(bytes.readUInt32BE(16)).toBe(1620)
  expect(artRequests).toBe(count)
  await page.getByRole('link', { name: '工具库', exact: true }).first().click()
  await expect(page).toHaveURL(/tools/)
  await page.goBack()
  await expect(canvas).toBeVisible()
  expect(await canvas.evaluate((node, old) => node === old, original)).toBe(true)
  expect(calls.filter((call) => call.includes('/results'))).toHaveLength(1)
})

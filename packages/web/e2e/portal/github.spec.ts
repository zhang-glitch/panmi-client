import { choose } from '../fixtures/fields'
import { readFile } from 'node:fs/promises'
import { test, expect } from '../fixtures/portal'
import { repo, sheet } from '../../tests/fixtures/ranking'

test('榜单操作按钮悬停轻微变暗且没有描边，松开恢复原色', async ({ page, calls }) => {
  await page.goto('/github?view=list')
  await expect.poll(() => calls).toContain('GET /github/rankings/weekly/results')
  const mobile = page.viewportSize()!.width <= 720
  const current = page.locator('.boards button[aria-pressed="true"]')
  await expect(current).toHaveCSS('height', mobile ? '44px' : '40px')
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
    name: 'project-' + i,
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
    const actions = (await page.locator('.rank-info').boundingBox())!
    if (target > 900) expect(actions.x).toBeGreaterThan(poster.x + poster.width)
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

test('手机榜单展开与收起使用居中图标，选中后保留当前榜单', async ({ page, calls }) => {
  test.skip(page.viewportSize()!.width > 720)
  await page.route('**/api/config/public', (route) =>
    route.fulfill({
      json: {
        site: { siteName: '盘觅', hotKeywords: [], qrCodes: [] },
        points: {},
        panTypes: [],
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
  await toggle.click()
  const last = page.getByRole('button', { name: '榜单4', exact: true })
  await last.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(last).toHaveAttribute('aria-pressed', 'true')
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

import { choose } from '../fixtures/fields'
import { sourceStatus } from '../../tests/fixtures/admin'
import { test, expect } from '../fixtures/portal'
import { searchConfig, toolConfig, pointsConfig, catalog, gift } from '../../tests/fixtures/admin'
import { sheet } from '../../tests/fixtures/ranking'
import type { Page } from '@playwright/test'
async function switchSection(page: Page, name: string) {
  if (page.viewportSize()!.width <= 720) await page.getByRole('button', { name: '管理栏目' }).click()
  await page
    .getByRole('navigation', { name: '管理栏目' })
    .getByRole('link', { name: new RegExp('^' + name + '(?: 有未保存修改)?$') })
    .click()
}
async function prepare(page: Page, role = 'admin') {
  const writes: { path: string; version: string; body: any }[] = []
  const values: Record<string, unknown> = {
    search_config: {
      ...searchConfig,
      channels: [
        ...searchConfig.channels,
        ...Array.from({ length: 24 }, (_, i) => ({
          id: 'library_' + (i + 1),
          name: '学习资料频道 ' + (i + 1),
          enabled: false,
        })),
      ],
    },
    tool_config: toolConfig,
    points_config: pointsConfig,
  }
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 'admin', nickname: '测试', role } }),
  )
  await page.route(
    (url) => url.pathname.startsWith('/api/admin/'),
    (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname,
        key = path.split('/').at(-1)!
      if (role !== 'admin') throw Error('非管理员不应发起管理请求')
      if (key === 'search-sources') return route.fulfill({ json: sourceStatus })
      if (key === 'probe')
        return route.fulfill({
          json: { status: 'ok', count: 12, durationMs: 337, titles: ['摄影入门教程'] },
        })
      if (req.method() !== 'GET') {
        const body = req.postDataJSON()
        writes.push({ path, body, version: req.headers()['if-match'] })
        if (key === 'reveal') return route.fulfill({ json: { code: 'G1K23ZX7JQS389YBUH2F9A' } })
        if (key === 'points') return route.fulfill({ json: { ok: true } })
        if (key === 'preview')
          return route.fulfill({ json: { ...sheet, items: [{ ...sheet.items[0], avatarUrl: null }] } })
        if (key === 'redeem-codes') return route.fulfill({ json: { ...gift, code: 'ONE-TIME' } })
        values[key] = { ...body.value, key, version: 2 }
      }
      const json =
        key === 'search-catalog'
          ? { ...catalog, currentVersion: '21b68df' }
          : key === 'redeem-codes'
            ? { items: [{ ...gift, maskedCode: 'G1****9A' }] }
            : values[key]
      return route.fulfill({
        json,
        headers: { ETag: '"' + (writes.length + 1) + '"', 'X-Config-State': 'applied' },
      })
    },
  )
  return writes
}
test('分类排序冲突只显示发生移动的位置，保留远端状态和本页顺序', async ({ page, calls }, info) => {
  await prepare(page)
  let version = 1
  const rows = ['生活', '开发', '游戏', '阅读'].map((label, i) => ({
    code: 'cat' + i,
    label,
    enabled: true,
    order: i + 1,
  }))
  let categories = structuredClone(rows)
  await page.route('**/api/admin/config/tool_config', (route) => {
    const req = route.request()
    if (req.method() === 'PUT') {
      expect(req.headers()['if-match']).toBe('"' + version + '"')
      if (++version === 2) {
        categories[0].order = 2
        categories[1].order = 1
        categories[3].enabled = false
        return route.fulfill({ status: 409, json: { code: 'VERSION_CONFLICT' } })
      }
      categories = req.postDataJSON().value.categories
    }
    return route.fulfill({ headers: { ETag: '"' + version + '"' }, json: { ...toolConfig, categories } })
  })
  await page.goto('/admin/tools')
  await page.getByRole('button', { name: '移动 cat2' }).press('Home')
  const save = page.getByRole('button', { name: '保存并生效' })
  await save.click()
  const modal = page.getByRole('dialog', { name: '处理版本冲突' })
  await expect(modal.locator('.original')).toContainText('2 · 开发')
  await expect(modal).not.toContainText('阅读')
  await modal.getByLabel('工具分类顺序 · 本页输入').check()
  await page.screenshot({ path: info.outputPath('order.png') })
  await modal.getByText('应用选择').click()
  await save.click()
  await expect(save).toHaveCount(0)
  expect(categories.map((c) => c.label)).toEqual(['游戏', '生活', '开发', '阅读'])
  expect(categories[3].enabled).toBe(false)
})

test('无权用户直接访问管理地址不展示管理导航，不请求配置', async ({ page, calls }) => {
  await prepare(page, 'user')
  await page.goto('/admin')
  await expect(page.getByRole('alert')).toContainText('没有管理权限')
  await expect(page.getByRole('link', { name: '管理', exact: true })).toHaveCount(0)
  expect(calls).toContain('GET /config/public')
})
test('管理员从门户进入，跨页保存仅提交本页，键盘与序号排序共享版本', async ({ page, calls }, info) => {
  const writes = await prepare(page)
  await page.goto('/')
  await page.getByRole('link', { name: '管理', exact: true }).click()
  await expect(page.getByText('搜索来源', { exact: true })).toBeVisible()
  const main = page.getByRole('switch', { name: 'main', exact: true })
  await expect(page.locator('.app-switch').filter({ has: main })).toBeVisible()
  await expect(main).toBeChecked()
  const width = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if ([1440, 375].includes(width)) {
    await page.screenshot({ path: info.outputPath('sources.png'), animations: 'disabled' })
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.screenshot({ path: info.outputPath('sources-dark.png'), animations: 'disabled' })
  }
  await page.getByRole('button', { name: /网盘类型/ }).click()
  await page.getByRole('button', { name: '移动 b' }).press('ArrowDown')
  const position = page.locator('.app-select').filter({ has: page.getByLabel('序号 b') })
  await expect(position).toHaveText('2')
  await choose(page, '序号 b', '0')
  const first = page.getByRole('button', { name: '移动 b' })
  await first.dragTo(page.getByRole('button', { name: '移动 a' }))
  await expect(position).toHaveText('2')
  await first.press('Home')
  await expect(position).toHaveText('1')
  const toggle = page.getByRole('switch', { name: '乙盘' })
  await expect(toggle).toBeChecked()
  await page.locator('.app-switch').filter({ has: toggle }).click()
  await expect(toggle).not.toBeChecked()
  await switchSection(page, '搜索行为')
  await page.getByRole('spinbutton', { name: /首屏等待时间/ }).fill('3')
  const save = page.getByRole('button', { name: '保存并生效' })
  await save.click()
  await expect(save).toHaveCount(0)
  await expect(page.locator('.config-status .other-drafts')).toBeVisible()
  await switchSection(page, '来源')
  await expect(page.getByText('有未保存修改')).toBeVisible()
  await save.click()
  await expect(save).toHaveCount(0)
  await expect.poll(() => writes.length).toBe(2)
  expect(writes[0].body.value.panTypes).toEqual(searchConfig.panTypes)
  expect(writes[1].body.value.panTypes[0].enabled).toBe(false)
  expect(writes[1].version).toBe('"2"')
  expect(writes[1].body.value.search.firstSeconds).toBe(3)
  expect(calls).toContain('GET /config/public')
})
test('管理员一键复制码值，编辑兑换码除码值外的配置', async ({ page, calls }, info) => {
  const writes = await prepare(page)
  if (page.viewportSize()!.width === 981)
    await page.addInitScript(() => localStorage.setItem('panmi-theme', 'dark'))
  await page.goto('/admin/codes')
  await expect(page.getByRole('button', { name: '查看码值' })).toHaveCount(0)
  const copy = page.locator('.copy-code')
  await expect(copy).toHaveAccessibleName('复制码值')
  await expect(copy).toHaveText('')
  const positions = await page
    .locator('.code-facts dd')
    .evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().top))
  if (page.viewportSize()!.width <= 720) {
    expect(Math.abs(positions[0] - positions[2])).toBeLessThan(2)
    expect(Math.abs(positions[1] - positions[3])).toBeLessThan(2)
  } else expect(Math.abs(positions[2] - positions[3])).toBeLessThan(2)
  await page.screenshot({ path: info.outputPath('code-row.png'), animations: 'disabled' })
  await copy.click()
  await expect(copy).toHaveAccessibleName('已复制')
  await expect(copy).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const check = copy.locator('svg.copied')
  await expect(check).toBeVisible()
  const sameColor = await check.evaluate(
    (icon) => getComputedStyle(icon).color === getComputedStyle(icon.parentElement!).color,
  )
  expect(sameColor).toBe(true)
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('code-copied.png'), animations: 'disabled' })
  await expect(page.getByText('G1K23ZX7JQS389YBUH2F9A')).toHaveCount(0)
  await page.getByRole('button', { name: '编辑', exact: true }).click()
  const input = page.getByRole('spinbutton', { name: '每次领取积分' })
  await expect(input).toHaveValue('5')
  await input.fill('0')
  await page.getByText('保存修改').click()
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await input.fill('8')
  await page.screenshot({ path: info.outputPath('code-edit.png'), animations: 'disabled' })
  await page.getByText('保存修改').click()
  await expect(page.locator('.code-card')).toContainText('8 积分 / 次')
  expect(writes.map((w) => w.path)).toEqual([
    '/api/admin/redeem-codes/gift/reveal',
    '/api/admin/redeem-codes/gift',
  ])
  expect(writes[1].body).toEqual({
    type: 'single',
    points: 8,
    maxUses: 1,
    perUser: 1,
    expiresAt: '2099-02-01T16:00:00.000Z',
  })
  expect(calls).toContain('GET /config/public')
  await expect(copy).toHaveAccessibleName('复制码值')
  await expect(page.locator('.code-card')).not.toContainText('G1K23ZX7JQS389YBUH2F9A')
})

test('草稿模板试查、未发布退出确认和创建兑换码', async ({ page, calls }, info) => {
  const writes = await prepare(page)
  await page.goto('/admin/rankings')
  await page.getByRole('button', { name: '编辑', exact: true }).first().click()
  await choose(page, '默认模板', 'forest')
  await page.getByRole('button', { name: '试查预览' }).click()
  await expect(page.locator('dialog canvas')).toHaveAttribute('height', '1800')
  await page.screenshot({ path: info.outputPath('board-preview.png'), animations: 'disabled' })
  expect(writes[0].body.board.template).toBe('forest')
  await page.getByText('应用到草稿').click()
  await expect(page.getByText('有未保存修改')).toBeVisible()
  await page.locator('.logo').click()
  await page.locator('.app-confirm').getByRole('button', { name: '返回编辑' }).click()
  await expect(page).toHaveURL(/admin\/rankings/)
  await page.getByText('撤销修改').click()
  await page.getByRole('button', { name: '放弃修改' }).click()
  await switchSection(page, '兑换码管理')
  await page.getByRole('button', { name: '创建兑换码', exact: true }).click()
  const code = page.getByRole('textbox', { name: '码值' })
  const initial = await code.inputValue()
  expect(initial).toMatch(/^[A-Z0-9-]{22}$/)
  await page.getByRole('button', { name: '取消', exact: true }).click()
  await expect(code).toHaveCount(0)
  await page.getByRole('button', { name: '创建兑换码', exact: true }).click()
  const current = await code.inputValue()
  expect(current).not.toBe(initial)
  const date = page.locator('dialog .app-date input')
  const points = page.getByRole('spinbutton', { name: '积分' })
  await points.fill('0')
  await page.getByText('确认创建').click()
  await expect(points).toBeFocused()
  await expect(date).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('dialog .input-problem')).toHaveText(['数值不能小于 1', '请选择日期'])
  for (const error of await page.locator('dialog .input-problem').all()) {
    await expect(error).toHaveCSS('font-size', '13px')
    expect(await error.evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none')
  }
  await points.fill('2')
  await expect(code).toHaveValue(current)
  await page.screenshot({ path: info.outputPath('date-error.png'), animations: 'disabled' })
  await date.click()
  await expect(page.locator('dialog .el-date-picker')).toBeVisible()
  if (page.viewportSize()!.width <= 720) {
    const arrows = page.locator('dialog .el-date-picker__header .el-picker-panel__icon-btn')
    await expect(arrows).toHaveCount(4)
    for (const arrow of await arrows.all()) {
      await expect(arrow).toHaveCSS('height', '40px')
    }
  }
  const cal = await page.locator('.app-calendar:visible').boundingBox()
  const actions = await page.locator('dialog .dialog-actions').boundingBox()
  expect(cal!.y).toBeGreaterThanOrEqual(0)
  expect(cal!.y + cal!.height).toBeLessThanOrEqual(actions!.y)
  expect(await page.locator('dialog[open]').evaluate((d) => d.scrollHeight <= d.clientHeight + 1)).toBe(
    true,
  )
  await page.screenshot({ path: info.outputPath('date.png'), animations: 'disabled' })
  await date.fill('2099-02-01')
  await date.press('Enter')
  await expect(page.locator('dialog .input-problem')).toHaveCount(0)
  await expect(date).not.toHaveAttribute('aria-invalid', 'true')
  await page.getByText('确认创建').click()
  await expect(page.getByText('ONE-TIME')).toBeVisible()
  const receipt = page.locator('.receipt button')
  const fill = await receipt.evaluate((el) => getComputedStyle(el).backgroundColor)
  const box = await receipt.boundingBox()
  await receipt.click()
  await expect(receipt.locator('svg.copied')).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(receipt).toHaveCSS('background-color', fill)
  expect(await receipt.boundingBox()).toEqual(box)
  await page.keyboard.press('Escape')
  await expect(page.getByText('ONE-TIME')).toHaveCount(0)
  expect(writes).toHaveLength(2)
  expect(writes[1].body).toMatchObject({ code: current, points: 2 })
  await expect(page.getByRole('button', { name: '创建兑换码', exact: true })).toBeFocused()
  expect(calls).toContain('GET /config/public')
})

test('来源管理整合主搜可用度、异常筛选和单源测试', async ({ page, calls }, info) => {
  const writes = await prepare(page)
  await page.goto('/admin/sources')
  const panel = page.locator('[data-panel="channels"]')
  await expect(panel.getByText('90%', { exact: true })).toBeVisible()
  await expect(panel.getByText('70%', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '刷新数据' })).toHaveCount(0)
  expect(
    await panel
      .locator('.rate strong')
      .evaluateAll(
        (nodes) =>
          nodes.length > 0 &&
          nodes.every(
            (node) =>
              node.scrollWidth <= node.clientWidth && parseFloat(getComputedStyle(node).fontSize) >= 16,
          ),
      ),
  ).toBe(true)

  await page.screenshot({ path: info.outputPath('sources.png'), animations: 'disabled' })
  await panel
    .locator('.overview')
    .getByRole('button', { name: /有异常/ })
    .click()
  await expect(panel.locator('.admin-entry')).toHaveCount(1)
  await panel.getByText('详情与试搜').click()
  await page.getByRole('button', { name: '近 30 天' }).click()
  await expect(panel.getByText('95%', { exact: true })).toBeVisible()
  expect(
    await panel
      .locator('.trend i.sample b')
      .last()
      .evaluate((el) => el.clientWidth > 1 && el.clientHeight > 1),
  ).toBe(true)
  await panel.getByLabel('试搜关键词').fill('教程')
  await panel.getByText('开始试搜').click()
  await expect(panel.getByText('摄影入门教程')).toBeVisible()
  await panel
    .locator('.admin-entry')
    .screenshot({ path: info.outputPath('detail.png'), animations: 'disabled' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.locator('.source-segments').getByRole('button', { name: /插件/ }).click()
  await expect(page.getByText('冷却中', { exact: true })).toBeVisible()
  const plugins = page.locator('[data-panel=plugins]')
  await plugins.locator('.params summary').first().click()
  await expect(plugins.getByText('参数说明').first()).toBeVisible()
  await page.locator('.source-header').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await page.screenshot({ path: info.outputPath('plugins.png'), animations: 'disabled' })
  const options = plugins.locator('.params[open]')
  await options.getByText('参数说明').click()
  await expect(page.getByRole('dialog')).toContainText('页码与每页数量')
  await page.keyboard.press('Escape')
  await expect(options.getByRole('button', { name: '页码与每页数量说明' })).toBeFocused()
  const tops = await options
    .locator('.fields label')
    .evaluateAll((labels) => labels.map((el) => el.getBoundingClientRect().top))
  expect(new Set(tops).size).toBe(page.viewportSize()!.width >= 980 ? 1 : 2)
  expect(await plugins.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page
    .locator('.source-segments')
    .getByRole('button', { name: /网盘类型/ })
    .click()
  const drives = page.locator('[data-panel=panTypes] .source-toolbar')
  await expect(drives.getByRole('button', { name: '已停用' })).toBeVisible()
  expect(await drives.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(writes).toHaveLength(0)
  expect(calls).toContain('GET /config/public')
})

test('来源功能检索和批量停用只影响匹配项，明暗主题均可浏览', async ({ page, calls }, info) => {
  const writes = await prepare(page)
  const ids = [
    'tgsearchers7',
    'Aliyun_4K_Movies',
    'BooksRealm',
    'xuexiziliaobaibaoku',
    'PikPak_Share_Channel',
    'yunpan139',
    'xx123pan',
    'wpzyk',
    // 宽屏侧栏和紧凑列表减少了页面高度，补足可滚动的测试数据。
    ...Array.from({ length: 5 }, (_, i) => 'example_channel_' + i),
  ]
  const channels = ids.map((id, i) => ({ id, enabled: i < 6, name: i === 0 ? 'TG 搜索频道 7' : id }))
  const runtime = {
    version: 1,
    sources: ids.slice(0, 6).map((id, i) => ({
      id,
      kind: 'channel',
      lastStatus: i === 2 ? 'timeout' : i === 4 ? 'empty' : 'ok',
      lastAt: 1798315200000,
      lastDurationMs: [370, 658, 2500, 810, 513, 674][i],
      consecutiveFailures: i === 2 ? 3 : 0,
      circuit: i === 2 ? 'open' : 'closed',
      retryAt: i === 2 ? 1798315230000 : undefined,
      skipped: i === 2 ? 5 : 0,
    })),
  }
  const history = sourceStatus.days.slice(0, 7).map((date, d) => ({
    date,
    version: 1,
    sources: ids.slice(0, 6).map((name, i) => {
      const timeouts = i === 2 ? 4 + d : 0
      return {
        kind: 'channel',
        name,
        attempts: 20,
        successes: 20 - timeouts,
        empty: i + d,
        failures: 0,
        timeouts,
      }
    }),
  }))
  await page.route('**/api/admin/config/search_config', (r) =>
    r.request().method() === 'GET'
      ? r.fulfill({
          json: { ...searchConfig, channels },
          headers: { ETag: '"1"', 'X-Config-State': 'applied' },
        })
      : r.fallback(),
  )
  await page.route('**/api/admin/search-sources', (r) =>
    r.fulfill({ json: { days: sourceStatus.days, history, runtime } }),
  )
  await page.goto('/admin/sources')
  const panel = page.locator('[data-panel=channels]')
  await expect(panel.getByText('冷却中')).toBeVisible()
  await expect(panel.getByText('检索频道中的图书与电子书')).toBeVisible()
  // 触发回顶按钮需要滚过 280px，宽屏侧栏不再占据页面顶部。
  await panel.locator('.source-toolbar').evaluate((el) => {
    el.scrollIntoView({ block: 'start' })
    if (window.scrollY < 300) window.scrollTo(0, 300)
  })
  const legend = panel.locator('.legend')
  const firstRow = panel.locator('.admin-entry').first()
  await expect(page.getByRole('button', { name: '回到顶部' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('list.png'), animations: 'disabled' })
  if (page.viewportSize()!.width >= 980) {
    await expect(legend).toBeVisible()
    await expect(legend.getByRole('button')).toHaveCount(2)
    const offsets = await panel.evaluate((el) => {
      const center = (element: Element) => {
        const rect = element.getBoundingClientRect()
        return rect.left + rect.width / 2
      }
      const headers = el.querySelectorAll('.legend > :not(:first-child)')
      const row = el.querySelector('.summary')!
      const cells = row.querySelectorAll('.metric strong, .runtime > span, .controls .switch')
      return Array.from(headers, (h, i) => Math.abs(center(h) - center(cells[i])))
    })
    expect(offsets).toHaveLength(5)
    expect(Math.max(...offsets)).toBeLessThan(1)
    expect((await firstRow.boundingBox())!.height).toBeLessThanOrEqual(76)
    for (const help of await legend.getByRole('button').all()) {
      const label = (await help.locator('span').boundingBox())!
      const icon = (await help.locator('svg').boundingBox())!
      expect(Math.abs(label.y + label.height / 2 - icon.y - icon.height / 2)).toBeLessThan(1)
      expect(icon.x - label.x - label.width).toBeCloseTo(3)
      await help.click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(help).toBeFocused()
    }
  } else {
    await expect(legend).toBeHidden()
    await expect(panel.locator('.source-toolbar .back-top')).toBeVisible()
    expect((await firstRow.boundingBox())!.height).toBeLessThan(230)
    const tiles = await firstRow
      .locator('.metric')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y))
    expect(new Set(tiles).size).toBe(1)
  }
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.emulateMedia({ colorScheme: 'dark' })
  await panel.getByRole('button', { name: 'BooksRealm' }).click()
  const opened = panel.locator('.expanded')
  await expect(opened).toContainText('连续异常 3 次')
  await opened.screenshot({ path: info.outputPath('cooldown.png'), animations: 'disabled' })
  await panel.getByLabel('搜索频道').fill('电子书')
  await expect(panel.locator('.admin-entry')).toHaveCount(1)
  await panel.getByRole('button', { name: /批量停用/ }).click()
  await page.getByRole('button', { name: '停用 1 项', exact: true }).click()
  await expect(panel.getByRole('img', { name: '将停用，尚未保存' })).toBeVisible()
  await expect(panel.getByText('待保存')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '保存并生效' })).toBeEnabled()
  await page.getByRole('button', { name: '保存并生效' }).click()
  await expect.poll(() => writes.length).toBe(1)
  expect(writes[0].body.value.channels).toEqual(
    channels.map((c) => (c.id === 'BooksRealm' ? { ...c, enabled: false } : c)),
  )
  expect(calls).toContain('GET /config/public')
})

test('管理配置说明可点击并键盘关闭，状态筛选可恢复', async ({ page, calls }, info) => {
  const writes = await prepare(page)
  await page.goto('/admin/sources')
  const panel = page.locator('[data-panel=channels]')
  const help = panel.getByRole('button', { name: '来源统计说明' })
  await help.click()
  const guide = page.getByRole('dialog', { name: '来源统计说明' })
  await expect(guide).toContainText('80%')
  expect(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('guide.png'), animations: 'disabled' })
  await guide.getByText('冷却与恢复探测', { exact: true }).click()
  await expect(guide.getByText(/连续异常 3 次后/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(guide).toHaveCount(0)
  await expect(help).toBeFocused()
  await panel.getByRole('button', { name: /无样本/ }).click()
  await expect(panel.locator('.source-toolbar')).toContainText('无样本')
  await panel.getByText('清除筛选').click()
  await expect(panel.locator('.source-toolbar')).toContainText('全部状态')
  await switchSection(page, '搜索行为')
  await page.getByRole('button', { name: '搜索行为说明' }).click()
  await expect(page.getByRole('dialog')).toContainText('首屏等待时间')
  await page.getByRole('button', { name: '关闭', exact: true }).click()
  await page.getByRole('button', { name: '后台补齐时间（秒）说明' }).click()
  await expect(page.locator('.guide-terms details[open]')).toContainText('持续更新分类数量')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.screenshot({ path: info.outputPath('keyword.png'), animations: 'disabled' })
  await page.keyboard.press('Escape')
  expect(writes).toHaveLength(0)
  expect(calls).toContain('GET /config/public')
})

test('管理栏目无需横滑即可访问，切换时保留当前页标识', async ({ page, calls }) => {
  await prepare(page)
  await page.goto('/admin/sources')
  const nav = page.getByRole('navigation', { name: '管理栏目' })
  const links = nav.getByRole('link')
  const phone = page.viewportSize()!.width <= 720
  const menu = page.getByRole('button', { name: '管理栏目' })
  if (phone) await menu.click()
  await expect(links).toHaveCount(phone ? 12 : 9)
  expect((await links.allTextContents()).map((s) => s.trim())).toEqual(
    phone
      ? [
          '来源',
          '搜索行为',
          '数据统计',
          '举报处理',
          '工具库',
          '工具管理',
          'GitHub 榜单',
          '站点内容',
          '用户管理',
          '积分规则',
          '兑换码管理',
          '接口限流',
        ]
      : [
          '来源',
          '搜索行为',
          '数据统计',
          '工具库',
          '积分规则',
          '兑换码管理',
          '用户管理',
          '站点内容',
          '接口限流',
        ],
  )
  await expect(nav).toBeInViewport({ ratio: 1 })
  for (const link of await links.all()) {
    await expect(link).toBeInViewport({ ratio: 1 })
    expect(await link.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  const rules = nav.getByRole('link', { name: '积分规则' })
  await rules.click()
  await expect(page).toHaveURL(/\/admin\/rules$/)
  if (phone) {
    await expect(nav).toBeHidden()
    await page.locator('#bottom').getByRole('link', { name: '管理', exact: true }).click()
  }
  await expect(rules).toHaveAttribute('aria-current', 'page')
})

test('管理页回到顶部不丢失输入', async ({ page, calls }, info) => {
  const writes = await prepare(page)
  await page.goto('/admin/sources')
  await expect(page.locator('.source-pages')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2))
  const toolbar = page.locator('[data-panel=channels] .source-toolbar')
  await page.screenshot({ path: info.outputPath('sticky.png'), animations: 'disabled' })
  if (page.viewportSize()!.width >= 980) {
    const heading = (await page.locator('[data-panel=channels] .legend').boundingBox())!
    const bar = (await toolbar.boundingBox())!
    expect(heading.y).toBeCloseTo(bar.y + bar.height, 0)
  }
  await page.getByRole('button', { name: /新增频道/ }).click()
  await expect(page.locator('.source-pages')).toContainText('1 / 2 页')
  const channel = page.getByLabel('频道标识', { exact: true })
  await expect(channel).toBeInViewport()
  const tools = (await toolbar.boundingBox())!
  expect((await channel.boundingBox())!.y).toBeGreaterThanOrEqual(tools.y + tools.height)
  await channel.fill('draft')
  await channel.blur()
  await page.locator('.source-segments').getByRole('button', { name: /插件/ }).click()
  await expect(channel).toBeHidden()
  await page.getByRole('button', { name: /去添加/ }).click()
  await expect(channel).toBeFocused()
  await channel.blur()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const up = page.getByRole('button', { name: '回到顶部' })
  await expect(up).toBeVisible()
  await up.click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(up).toBeHidden()
  await expect(channel).toHaveValue('draft')
  expect(calls).toContain('GET /config/public')
  expect(writes).toHaveLength(0)
})

test('积分规则直接展示三项，错误定位后可撤销', async ({ page, calls }) => {
  const writes = await prepare(page)
  await page.goto('/admin/rules')
  await expect(page.locator('.rules input:visible')).toHaveCount(3)
  const width = page.viewportSize()!.width
  if (width >= 360 && width <= 720) {
    const offsets = await page.locator('.rules .guided-field').evaluateAll((rows) =>
      rows.map((row) => {
        const title = row.querySelector('.guided-heading')!.getBoundingClientRect()
        const input = row.querySelector('input')!.getBoundingClientRect()
        return Math.abs(title.y + title.height / 2 - input.y - input.height / 2)
      }),
    )
    expect(offsets).toHaveLength(3)
    for (const offset of offsets) expect(offset).toBeLessThan(1)
  }
  await expect(page.locator('.el-collapse')).toHaveCount(0)
  const input = page.getByRole('spinbutton', { name: '查看详情消耗' })
  await input.fill('1001')
  await page.getByText('保存并生效').click()
  await expect(input).toBeFocused()
  await expect(input).toBeInViewport()
  expect(writes).toHaveLength(0)
  await input.fill('5')
  await expect(page.locator('.admin-save')).toBeVisible()
  await page.getByText('撤销修改').click()
  await page.getByRole('button', { name: '放弃修改' }).click()
  await expect(page.locator('.group-dirty,.admin-save')).toHaveCount(0)
  const restore = page.getByRole('button', { name: '恢复草稿' })
  await expect(restore).toBeFocused()
  await restore.click()
  await expect(input).toHaveValue('5')
  await expect(restore).toHaveCount(0)
  await page.getByText('撤销修改').click()
  await page.getByRole('button', { name: '继续编辑' }).click()
  await expect(input).toHaveValue('5')
  expect(writes).toHaveLength(0)
  expect(calls).toContain('GET /config/public')
})
test('短屏暗色新增分类时，导航和键盘都不能挡住输入框', async ({ page, calls }) => {
  await prepare(page)
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 568 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/admin/tools')
  await page.getByRole('button', { name: '新增分类' }).click()
  await page.getByLabel('分类标识', { exact: true }).fill('!err')
  const name = page.getByLabel('分类名称', { exact: true })
  await name.fill('工具')
  await expect(page.locator('.admin-save')).toHaveCount(0)
  if (page.viewportSize()!.width <= 720) {
    await expect(page.getByRole('button', { name: '添加到草稿' })).toHaveCSS('min-height', '44px')
  }
  const bottom = async () => name.evaluate((input) => input.getBoundingClientRect().bottom)
  const nav = await page.locator('#bottom').boundingBox()
  await expect.poll(bottom).toBeLessThanOrEqual(nav?.y ?? 568)
  await page.evaluate(() => {
    const viewport = window.visualViewport!
    Object.defineProperties(viewport, { height: { value: 282 }, offsetTop: { value: 21 } })
    viewport.dispatchEvent(new Event('resize'))
  })
  await expect.poll(bottom).toBeLessThanOrEqual(303)
  await expect(name).toBeFocused()
  expect(calls).toContain('GET /config/public')
})

test('工具分类按需编辑、取消、创建及排序，投稿设置应用后保留待添加输入', async ({ page, calls }) => {
  const writes = await prepare(page)
  await page.goto('/admin/tools')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('编辑 游戏').click()
  const name = page.getByLabel('分类名称（game）')
  await expect(name).toBeFocused()
  await name.fill('示例')
  await name.press('Escape')
  await expect(button('编辑 游戏')).toBeVisible()
  await expect(page.locator('.admin-save')).toHaveCount(0)
  const width = page.viewportSize()!.width
  if (width <= 720) {
    const [title, count] = await page
      .locator('.category-tools h3, .category-tools small')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
    expect(count.left).toBeGreaterThan(title.right)
    expect(Math.abs(title.y + title.height / 2 - (count.y + count.height / 2))).toBeLessThan(1)
    const [heading, boards, review] = await page
      .locator('.config-head h2, .config-head a')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
    expect(boards.y).toBe(review.y)
    if (width >= 360) expect(boards.top).toBeLessThan(heading.bottom)
  }
  await button('新增分类').click()
  if (width <= 720) {
    const tools = await page.locator('.category-tools').boundingBox()
    const settings = await button('投稿设置').boundingBox()
    expect(settings!.x + settings!.width).toBeCloseTo(tools!.x + tools!.width, 0)
    expect(tools!.height).toBeLessThan(2 * settings!.height)
  }
  await page.getByLabel('工具库简介').fill('发现实用工具')
  await page.getByLabel('分类标识', { exact: true }).fill('art')
  await button('投稿设置').click()
  await page.getByRole('button', { name: '网址黑名单说明' }).click()
  await expect(page.locator('.config-guide details[open]')).toContainText('匹配的站点')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: '投稿设置' })).toBeVisible()
  await page.getByRole('spinbutton', { name: '每日投稿上限' }).fill('14')
  await button('应用到草稿').click()
  expect(writes).toHaveLength(0)
  await page.getByRole('button', { name: /去添加/ }).click()
  await expect(page.getByLabel('分类标识', { exact: true })).toBeFocused()
  await page.getByLabel('分类名称').fill('美术')
  await button('添加到草稿').click()
  await button('移动 art').press('Home')
  await button('编辑 美术').click()
  await page.getByLabel('分类名称（art）').fill('艺术')
  await button('完成编辑').click()
  await button('保存并生效').click()
  await expect(page.locator('.admin-save')).toHaveCount(0)
  expect(writes[0].body.value.dailySubmitLimit).toBe(14)
  expect(writes[0].body.value.libraryIntro).toBe('发现实用工具')
  expect(writes[0].body.value.categories[0]).toMatchObject({ code: 'art', label: '艺术', order: 1 })
  expect(calls).toContain('GET /config/public')
})

test('不同管理页共享新增、查询和行操作样式', async ({ page, calls }) => {
  await prepare(page)
  await page.route('**/api/admin/tools*', (route) =>
    route.fulfill({ json: { items: [], pendingCount: 0 } }),
  )
  await page.route('**/api/admin/users*', (route) => route.fulfill({ json: { items: [] } }))
  async function style(name: string) {
    const action = page.getByRole('button', { name, exact: true }).first()
    await expect(action).toBeEnabled()
    return action.evaluate((el) => {
      const css = getComputedStyle(el)
      return [
        el.getBoundingClientRect().height,
        css.fontSize,
        css.fontWeight,
        css.borderRadius,
        css.backgroundColor,
        css.color,
        css.boxShadow,
        el.querySelector('svg')?.getBoundingClientRect().width,
      ]
    })
  }
  await page.goto('/admin/review')
  const create = await style('发布工具')
  expect(calls).toContain('GET /config/public')
  const search = await style('查询')
  expect(create[0]).toBe(search[0])
  expect(create[7]).toBe(16)
  await page.goto('/admin/users')
  expect(await style('查询')).toEqual(search)
  for (const [path, name] of [
    ['sources', '新增频道'],
    ['tools', '新增分类'],
    ['codes', '创建兑换码'],
  ]) {
    await page.goto('/admin/' + path)
    expect(await style(name)).toEqual(create)
    if (path === 'tools') {
      const group = page.locator('.category-tools .admin-row')
      await expect(group).toHaveCSS('column-gap', '8px')
      const [settings, add] = await group
        .locator('button')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
      expect(settings.height).toBe(add.height)
      if (page.viewportSize()!.width <= 520) expect(Math.abs(settings.width - add.width)).toBeLessThan(1)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  const edit = await style('编辑')
  expect(edit[4]).toBe('rgba(0, 0, 0, 0)')
  expect(edit[6]).toBe('none')
})

test('行操作按后果变色，状态仅圆点着色，键盘焦点和热区可辨', async ({ page, calls }) => {
  await prepare(page)
  await page.goto('/admin/codes')
  const edit = page.locator('.code-actions .row-action').first()
  const stop = page.locator('.code-actions .danger')
  const state = page.locator('.code-identity .status-dot')
  await expect(state).toHaveText('可领取')
  await expect(state).toHaveCSS('font-size', '14px')
  await expect(state).toHaveCSS('column-gap', '8px')
  await expect(edit).toHaveCSS('font-size', page.viewportSize()!.width <= 520 ? '13px' : '14px')
  await expect(page.locator('.code-actions')).toHaveCSS('column-gap', '4px')
  // 量文字边界而非只看 flex 的 gap，覆盖按钮内边距和最小触控宽度。
  const distance = await page.locator('.code-actions button').evaluateAll((buttons) => {
    const [first, second] = buttons.map((button) => {
      const range = document.createRange()
      range.selectNodeContents(button)
      return range.getBoundingClientRect()
    })
    return second.left - first.right
  })
  expect(distance).toBeGreaterThanOrEqual(15)
  expect(distance).toBeLessThanOrEqual(23)
  await expect(state).toHaveAttribute('data-tone', 'success')
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await expect(page.locator('html')).toHaveAttribute('data-theme', scheme)
    const dark = scheme === 'dark'
    await expect(state).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(state).toHaveCSS('color', dark ? 'rgb(198, 211, 229)' : 'rgb(67, 83, 105)')
    await expect(state).toHaveCSS('width', '6px', { pseudo: 'before' })
    await expect(state).toHaveCSS('background-color', dark ? 'rgb(66, 214, 160)' : 'rgb(22, 160, 116)', {
      pseudo: 'before',
    })
    for (const [button, rest, over] of [
      [
        edit,
        dark ? 'rgb(161, 212, 255)' : 'rgb(37, 93, 157)',
        dark ? 'rgb(197, 229, 255)' : 'rgb(23, 74, 134)',
      ],
      [
        stop,
        dark ? 'rgb(255, 170, 192)' : 'rgb(164, 37, 66)',
        dark ? 'rgb(255, 197, 212)' : 'rgb(136, 27, 53)',
      ],
    ] as const) {
      await page.mouse.move(0, 0)
      await expect(button).toHaveCSS('color', rest)
      await button.scrollIntoViewIfNeeded()
      const before = await button.boundingBox()
      if (page.viewportSize()!.width <= 720) {
        expect(before!.height).toBeGreaterThanOrEqual(44)
        expect(before!.width).toBeGreaterThanOrEqual(44)
      }
      await button.hover()
      await expect(button).toHaveCSS('color', over)
      await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      expect(await button.boundingBox()).toEqual(before)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await edit.focus()
  await page.keyboard.press('Tab')
  await expect(stop).toBeFocused()
  await expect(stop).not.toHaveCSS('box-shadow', 'none')
  expect(calls).toContain('GET /config/public')
})

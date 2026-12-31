import { test, expect } from '../fixtures/portal'
import { choose, expectPhoneFields } from '../fixtures/fields'
import {
  searchConfig,
  pointsConfig,
  toolConfig,
  gift,
  catalog,
  sourceStatus,
  revision,
} from '../../tests/fixtures/admin'
import { siteConfig, notice } from '../../tests/fixtures/site'
import { fixture } from '../fixtures/site'
import { report, reviewItem, stats, quality } from '../../tests/fixtures/moderation'
import type { Page, TestInfo, Locator } from '@playwright/test'

async function setup(page: Page, info: TestInfo, tab: string) {
  const records: Record<string, unknown> = {
    search_config: searchConfig,
    points_config: pointsConfig,
    tool_config: toolConfig,
    site_config: { ...siteConfig, qrCodes: [] },
    'search-catalog': catalog,
    'search-sources': sourceStatus,
    'redeem-codes': { items: [gift] },
    users: { items: [{ id: 'u', nickname: '小林', role: 'user', status: 'active', balance: 35 }] },
    reports: { items: [report] },
    tools: { items: [reviewItem] },
    notices: { items: [notice] },
    content: { items: [revision] },
    rate_limit_config: {
      key: 'rate_limit_config',
      total: { id: 'global', name: '全部接口合计', guest: 240, user: 480 },
      routes: [],
      overrides: {},
      dynamicKeyFailuresPerIp: 8,
      defaultDynamicKeyFailuresPerIp: 8,
    },
  }
  const writes: string[] = []
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '小盘', role: 'admin' } }),
  )
  await page.route('**/api/admin/**', (r) => {
    const req = r.request(),
      key = new URL(req.url()).pathname.split('/').at(-1)!
    const headers = { ETag: '"' + (writes.length + 1) + '"', 'X-Config-State': 'applied' }
    if (req.method() === 'GET') return r.fulfill({ json: records[key], headers })
    writes.push(req.postData()!)
    if (writes.length === 1) return r.fulfill({ status: 503, json: { message: '保存失败，请稍后重试' } })
    const data = req.postDataJSON()
    if (key.endsWith('_config')) records[key] = { key, ...data.value }
    return r.fulfill({
      json: key.endsWith('_config')
        ? records[key]
        : { ...data, balance: 38, result: '已处理', row: { ...gift, ...data } },
      headers,
    })
  })
  await page.goto('/admin/' + tab)
  const dialog = page.locator('dialog.admin-dialog[open]')
  const btn = (name: string) => page.getByRole('button', { name, exact: true }).first()
  async function shot(name: string, area?: Locator) {
    await page.mouse.move(0, 0)
    await page.waitForTimeout(250)
    const options = { path: info.outputPath(name + '.png'), animations: 'disabled' as const }
    if (area) await area.screenshot(options)
    else await page.screenshot(options)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  async function retry(submit: Locator, input: Locator, name: string, confirm = false) {
    const value = await input.inputValue()
    const send = async () => {
      await submit.click()
      if (confirm) await page.locator('.app-confirm .el-button--primary').click()
    }
    await send()
    const toast = page.locator('.admin-error-message')
    await expect(toast).toHaveCount(1)
    await expect(toast).toContainText('保存失败')
    await expect(input).toHaveValue(value)
    await shot(name)
    await toast.locator('.el-message__closeBtn').click()
    await expect(toast).toHaveCount(0)
    if (await btn('重新保存').isVisible()) await btn('重新保存').click()
    else await send()
    await expect.poll(() => writes.length).toBe(2)
    expect(writes[1]).toEqual(writes[0])
    await expect(submit).toBeHidden()
  }
  return { shot, btn, retry, dialog, writes }
}

for (const tab of ['search', 'rules', 'site', 'limits', 'tools', 'sources', 'rankings']) {
  test(tab + ' 配置校验、保存失败、保留修改后重试', async ({ page, calls }, info) => {
    const { shot, btn, retry, dialog, writes } = await setup(page, info, tab)
    let input: Locator | undefined
    if (tab === 'tools' || tab === 'sources') {
      const category = tab === 'tools'
      await page.getByRole('button', { name: category ? /新增分类/ : /新增频道/ }).click()
      const form = page.locator('form.pending-entry:visible')
      const code = form.locator('input').first()
      if (category) await form.locator('input').last().fill('阅读')
      await code.fill('!test')
      await code.blur()
      await expect(form.locator('.input-problem')).toBeVisible()
      await form.scrollIntoViewIfNeeded()
      await expectPhoneFields(form.getByRole('textbox'), category ? 320 : 360)
      if (page.viewportSize()!.width <= 720) {
        const error = await form.locator('.input-problem').boundingBox()
        const field = await form.locator('.app-input').first().boundingBox()
        expect(error!.y).toBeGreaterThanOrEqual(field!.y + field!.height)
        expect(error!.width).toBeGreaterThanOrEqual(field!.width)
      }
      const boxes = await form
        .locator('label,button')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top))
      if (category && page.viewportSize()!.width > 760) expect(boxes[2]).toBe(boxes[3])
      await shot(tab + '-invalid')
      await code.fill(category ? 'game' : 'main')
      await expect(form).toContainText('已存在')
      await shot(tab + '-duplicate')
      await code.fill('reading')
      await btn('添加到草稿').click()
    } else if (tab === 'rankings') {
      await page.getByRole('button', { name: /新增榜单/ }).click()
      const url = dialog.locator('input[type=url]')
      await url.fill('invalid')
      await url.blur()
      await expect(dialog).toHaveAccessibleName('新增榜单')
      await expect(dialog.locator('.input-problem')).toHaveCount(1)
      await expect(dialog.locator('.input-problem')).toContainText('GitHub')
      await shot('new-board', dialog)
      await url.fill('https://github.com/search?q=topic:reading')
      await dialog.getByLabel(/榜单名称/).fill('阅读榜')
      await btn('应用到草稿').click()
    } else {
      const config = {
        search: ['#firstSeconds', '31', '3'],
        rules: ['.rules input', '1001', '5'],
        site: ['.site-fields input', '', '盘觅测试'],
        limits: ['#key-failures', '-1', '9'],
      }[tab]!
      input = page.locator(config[0]).first()
      await input.fill(config[1])
      await input.blur()
      if (tab === 'search') await expect(page.locator('.input-problem')).toContainText('30')
      await shot(tab + '-invalid')
      await input.fill(config[2])
    }
    const save = btn('保存并生效')
    if (!input) {
      await save.click()
      const toast = page.locator('.admin-error-message')
      await expect(toast).toContainText('保存失败')
      await expect(page.getByText(/保存失败/)).toHaveCount(1)
      await expect(page.locator('.success-feedback')).toHaveCount(0)
      await shot(tab + '-retry')
      await toast.locator('.el-message__closeBtn').click()
      await expect(page.locator('.failed-save')).toContainText('修改已保留')
      await btn('重新保存').click()
      await expect(save).toBeHidden()
      expect(writes[1]).toEqual(writes[0])
      await expect(
        page
          .getByText(tab === 'tools' ? '阅读' : tab === 'sources' ? 'reading' : '阅读榜', {
            exact: true,
          })
          .first(),
      ).toBeVisible()
    } else {
      await retry(save, input, tab + '-retry')
      if (tab === 'search') expect(JSON.parse(writes[1]).value.search.firstSeconds).toBe(3)
    }
  })
}

for (const tab of [
  'users',
  'reports',
  'review',
  'rankings',
  'codes',
  'site',
  'notice-new',
  'catalog',
  'ban',
]) {
  test(tab + ' 弹窗保留输入并重试', async ({ page, calls }, info) => {
    const { dialog, btn, shot, retry } = await setup(
      page,
      info,
      tab === 'notice-new' ? 'site' : tab === 'catalog' ? 'sources' : tab === 'ban' ? 'users' : tab,
    )
    let input: Locator
    let confirm = false
    if (tab === 'ban') {
      await btn('封禁').click()
      input = dialog.locator('textarea')
      confirm = true
    } else if (tab === 'users') {
      await btn('调整积分').click()
      const amount = dialog.locator('input').first()
      await dialog.locator('textarea').fill('积分补发')
      await expect(dialog.locator('#zero-change')).toBeVisible()
      await amount.fill('-36')
      await amount.blur()
      await shot('balance-invalid', dialog)
      await amount.fill('3')
      input = dialog.locator('textarea')
      confirm = true
    } else if (tab === 'reports') {
      await btn('处理').click()
      await choose(page, '处理方式', 'hide')
      input = dialog.locator('textarea')
    } else if (tab === 'review') {
      await btn('拒绝').click()
      input = dialog.locator('textarea')
    } else if (tab === 'rankings') {
      await btn('内容维护').click()
      await btn('改用途').click()
      input = dialog.getByLabel('用途短句')
    } else if (tab === 'catalog') {
      await btn('检查更新').click()
      input = dialog.getByLabel('操作原因')
      confirm = true
    } else if (tab === 'codes') {
      await btn('编辑').click()
      input = dialog.getByRole('spinbutton').first()
      await input.fill('0')
      await input.blur()
      await shot('points-invalid', dialog)
    } else {
      await page.locator('[data-panel=notices] .el-collapse-item__header').click()
      if (tab === 'site') {
        await page
          .getByRole('button', { name: /编辑公告/ })
          .first()
          .click()
        confirm = true
      } else {
        await btn('新增公告').click()
        await dialog.locator('input').first().fill('   ')
        await dialog.locator('input').first().blur()
        await expect(dialog.locator('.input-problem')).toHaveCount(1)
        await dialog.locator('input').first().fill('本周更新')
      }
      input = dialog.locator('textarea')
    }
    await input.fill(tab === 'codes' ? '9' : '内容已核对，补充说明')
    await shot(tab + '-dialog', dialog)
    await retry(dialog.locator('button.primary').last(), input, tab + '-failure', confirm)
  })
}

test('二维码编辑更换图片，上传失败后重试并再次打开草稿', async ({ page, calls }, info) => {
  const { admin, png, state } = await fixture(page, 1)
  await admin()
  await page.route(
    '**/api/admin/qr-images',
    (r) => r.fulfill({ status: 503, json: { message: '上传失败，请重试' } }),
    { times: 1 },
  )
  await page.goto('/admin/site')
  await page.locator('[data-panel=qr] .el-collapse-item__header').click()
  const edit = page.getByRole('button', { name: /编辑二维码/ }).first()
  await edit.click()
  const dialog = page.locator('dialog.qr-dialog')
  const name = dialog.getByLabel('名称', { exact: true })
  await expect(name).toHaveValue('盘觅公众号')
  if (page.viewportSize()!.width > 768) await expect(name).toBeFocused()
  await name.fill('读者社区')
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'code.png', mimeType: 'image/png', buffer: png })
  const submit = dialog.getByRole('button', { name: '应用到草稿' })
  await submit.click()
  await expect(dialog.locator('.admin-error-message')).toContainText('上传失败')
  await expect(name).toHaveValue('读者社区')
  await expect(dialog.locator('img')).toHaveAttribute('src', /^blob:/)
  await page.screenshot({ path: info.outputPath('qr-retry.png'), animations: 'disabled' })
  await submit.click()
  await expect(dialog).toHaveCount(0)
  await edit.click()
  await expect(name).toHaveValue('读者社区')
  expect(state.uploads).toBe(1)
  expect(state.saves).toBe(0)
})
test('统计加载失败后重试，筛选来源', async ({ page, calls }, info) => {
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '小盘', role: 'admin' } }),
  )
  await page.route('**/api/admin/stats', (r) => r.fulfill({ json: { ...stats, quality } }))
  await page.route(
    '**/api/admin/stats',
    (r) => r.fulfill({ status: 503, json: { message: '加载失败' } }),
    { times: 1 },
  )
  await page.goto('/admin/stats')
  await page.getByRole('button', { name: '重试', exact: true }).click()
  const search = page.getByLabel('搜索来源名称')
  await search.fill('摄影')
  await expect(search).toHaveValue('摄影')
  await page.screenshot({ path: info.outputPath('stats-filter.png'), animations: 'disabled' })
})

test('来源试搜、插件参数校验和失败重试', async ({ page, calls }, info) => {
  const { btn, shot, retry } = await setup(page, info, 'sources')
  const panel = page.locator('[data-panel=channels]')
  await page.route('**/api/admin/**/probe', (route) =>
    route.fulfill({ json: { status: 'ok', count: 1, durationMs: 150, titles: ['摄影入门'] } }),
  )
  await page.route(
    '**/api/admin/**/probe',
    (route) => route.fulfill({ status: 503, json: { message: '试搜失败' } }),
    { times: 1 },
  )
  await panel.getByText('详情与试搜').first().click()
  const keyword = panel.getByLabel('试搜关键词')
  await keyword.fill('摄影')
  await keyword.fill('')
  await keyword.blur()
  await expect(panel.locator('form .input-problem')).toBeVisible()
  await keyword.fill('摄影')
  await btn('开始试搜').click()
  await expect(panel.locator('.admin-error-message')).toContainText('试搜失败')
  await btn('开始试搜').click()
  await expect(panel.getByText('摄影入门')).toBeVisible()
  await page.locator('.source-segments button').filter({ hasText: '插件' }).first().click()
  const plugins = page.locator('[data-panel=plugins]')
  await plugins.locator('details.params summary').first().click()
  const field = plugins.getByLabel('页码', { exact: true })
  await field.fill('1001')
  await field.blur()
  await expect(plugins.locator('.input-problem')).toBeVisible()
  await shot('plugin-invalid', plugins.locator('.params[open]'))
  await field.fill('2')
  await choose(page, '方向', 'desc')
  await plugins.locator('details.params summary').last().click()
  await choose(page, 'proxy', 'env:PANMI_PLUGIN_AIPAN_PROXY')
  await retry(btn('保存并生效'), field, 'plugin-failed')
})
test('分类重命名和投稿设置校验后保存', async ({ page, calls }, info) => {
  const { btn, shot, dialog, writes } = await setup(page, info, 'tools')
  await btn('编辑 游戏').click()
  const name = page.getByLabel('分类名称（game）')
  await name.fill('')
  await btn('完成编辑').click()
  await expect(page.locator('.category-info .input-problem')).toBeVisible()
  await shot('rename-empty')
  await name.fill('娱乐')
  await btn('完成编辑').click()
  await btn('投稿设置').click()
  const limit = dialog.getByRole('spinbutton')
  await limit.fill('0')
  await btn('应用到草稿').click()
  await expect(limit).toBeFocused()
  await limit.fill('3')
  const tags = dialog.getByLabel('建议标签', { exact: true })
  await tags.fill('字'.repeat(33))
  await expect(btn('应用到草稿')).toBeDisabled()
  await shot('submission-invalid', dialog)
  await tags.fill('中文，开源')
  await btn('应用到草稿').click()
  await btn('保存并生效').click()
  await expect(page.locator('.admin-error-message')).toHaveCount(1)
  await btn('重新保存').click()
  await expect(btn('保存并生效')).toBeHidden()
  expect(writes[1]).toEqual(writes[0])
  await page.reload()
  await btn('投稿设置').click()
  await expect(limit).toHaveValue('3')
  await expect(tags).toHaveValue('中文，开源')
})
test('兑换码创建失败时保留同一码值，重试只生成一份回执', async ({ page, calls }, info) => {
  const { btn, dialog, shot } = await setup(page, info, 'codes')
  const keys: string[] = []
  await page.route('**/api/admin/redeem-codes', (r) => {
    if (r.request().method() === 'GET') return r.fallback()
    keys.push(r.request().headers()['idempotency-key'])
    if (keys.length === 1) return r.fulfill({ status: 503, json: { message: '创建失败' } })
    return r.fulfill({ json: { ...gift, code: r.request().postDataJSON().code } })
  })
  await btn('创建兑换码').click()
  const code = dialog.getByRole('textbox', { name: '码值' })
  const initial = await code.inputValue()
  const width = page.viewportSize()!.width
  if (width <= 720) {
    const [points, uses] = await dialog
      .getByRole('spinbutton')
      .evaluateAll((inputs) => inputs.map((input) => input.getBoundingClientRect().toJSON()))
    if (width < 360) {
      expect(uses.top).toBeGreaterThan(points.bottom)
      expect(uses.left).toBeCloseTo(points.left, 0)
    } else {
      expect(uses.left).toBeGreaterThan(points.right)
      expect(uses.top).toBeCloseTo(points.top, 0)
    }
  }
  await code.fill('错误！')
  await code.blur()
  await expect(dialog.locator('.input-problem')).toHaveCount(1)
  await code.fill(initial)
  const date = dialog.locator('.app-date input')
  await date.click()
  await date.fill('2099-02-01')
  await date.press('Enter')
  await btn('确认创建').click()
  await expect(dialog.locator('.admin-error-message')).toContainText('创建失败')
  await expect(code).toHaveValue(initial)
  await shot('issue-failure')
  await btn('确认创建').click()
  await expect(dialog.locator('output')).toHaveText(initial)
  expect(keys[0]).toBeTruthy()
  expect(keys).toEqual([keys[0], keys[0]])
})

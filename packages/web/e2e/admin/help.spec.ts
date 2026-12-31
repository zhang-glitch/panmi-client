import { test, expect } from '../fixtures/portal'
import { expectLinkHover } from '../fixtures/linkAction'
import { searchConfig, pointsConfig, toolConfig, gift } from '../../tests/fixtures/admin'
import { stats, quality, reviewItem, report } from '../../tests/fixtures/moderation'
import { siteConfig } from '../../tests/fixtures/site'

test('管理栏目说明、字段对齐与键盘操作', async ({ page, calls }, info) => {
  test.setTimeout(120000)
  const data: Record<string, unknown> = {
    search_config: searchConfig,
    points_config: pointsConfig,
    tool_config: toolConfig,
    site_config: { ...siteConfig, qrCodes: [] },
    'redeem-codes': { items: [gift] },
    stats: { ...stats, quality },
    tools: { items: [reviewItem] },
    reports: { items: [report] },
    notices: { items: [] },
    users: {
      items: ['user', 'admin', 'user'].map((role, i) => ({
        id: '1234567890abcdef1234567' + i,
        nickname: ['测试读者', '内容编辑', '小林'][i],
        role,
        status: i === 2 ? 'banned' : 'active',
        balance: 100 + i,
      })),
    },
    rate_limit_config: {
      key: 'rate_limit_config',
      total: { id: 'global', name: '全部接口合计', guest: 240, user: 480 },
      routes: ['资源搜索', '关键词联想', '翻页与轮询'].map((name, i) => ({
        id: 'GET /api/search/' + i,
        group: '搜索与资源',
        name,
        guest: 15,
        user: 30,
      })),
      overrides: {},
      dynamicKeyFailuresPerIp: 8,
      defaultDynamicKeyFailuresPerIp: 8,
    },
  }
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '测试', role: 'admin' } }),
  )
  await page.route('/api/admin/**', (r) => {
    expect(r.request().method()).toBe('GET')
    const key = new URL(r.request().url()).pathname.split('/').at(-1)!
    return r.fulfill({ json: data[key], headers: { ETag: '"1"', 'X-Config-State': 'applied' } })
  })
  const capture = async (name: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const widths = await page.locator('.guided-field > .app-select:visible').evaluateAll((items) =>
      items.map((el) => {
        const row = el.parentElement!.getBoundingClientRect()
        const field = el.getBoundingClientRect()
        return window.innerWidth <= 720 && el.closest('.identity-fields')
          ? Math.abs(field.right - row.right)
          : Math.abs(field.width - row.width)
      }),
    )
    for (const diff of widths) expect(diff, name).toBeLessThan(2)
    await page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' })
  }
  let checkedHover = false
  const checkHelp = async (name: string, term: string) => {
    const button = page.getByRole('button', { name: name + '说明', exact: true })
    expect(await button.getAttribute('title'), name).toBeNull()
    if (!checkedHover) {
      const before = await button.evaluate((el) => getComputedStyle(el).backgroundColor)
      await button.hover()
      expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor), name).toBe(before)
      checkedHover = true
    }
    await button.click()
    const guide = page.locator('dialog.config-guide[open]')
    await expect(guide.locator('details[open] summary')).toHaveText(term)
    if (page.viewportSize()!.width <= 720) {
      const head = guide.locator(':scope > .admin-row').first()
      expect((await head.boundingBox())!.height).toBeLessThan(60)
      expect((await head.locator('button').boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    if (name === '用户管理') {
      await page.emulateMedia({ colorScheme: 'dark' })
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
      await capture('users-guide')
      await page.emulateMedia({ colorScheme: 'light' })
    }
    expect(await guide.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await page.keyboard.press('Escape')
    await expect(guide).toHaveCount(0)
    await expect(button).toBeFocused()
  }
  for (const [tab, selector] of Object.entries({
    search: '.setting input[type="number"]',
    rules: '.rules input',
    tools: '.ordered-item',
    codes: '.code-card',
    users: '.member-id',
    site: '.site-fields',
    stats: '.totals',
    limits: '.limit-row',
    rankings: '.boards',
    review: '.moderation-row',
    reports: '.moderation-row',
  })) {
    await page.goto('/admin/' + tab)
    await expect(page.locator(selector).first()).toBeVisible()
    const phone = page.viewportSize()!.width <= 720
    await page
      .locator(phone ? '.admin-heading' : '.admin-nav')
      .evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await capture(tab)
    if (page.viewportSize()!.width <= 720) {
      const small = await page
        .locator(
          '.admin-heading button, .admin-back, .source-segments button, .member-id, .groups button.chip, .compare summary, .review-entry .address a, .config-actions a',
        )
        .evaluateAll((items) =>
          items
            .filter((el) => {
              const height = el.getBoundingClientRect().height
              // 分组和标题沿用各自原来的高度，列表操作保持 44px 热区。
              if (el.matches('.groups button.chip')) return height < 34
              if (el.matches('.source-segments button')) return height < 36
              if (el.matches('.admin-heading button, .admin-back, .config-actions a')) return height < 40
              return height > 0 && height < 44
            })
            .map((el) => el.textContent?.trim()),
        )
      expect(small, tab).toEqual([])
    }
    if (tab === 'review' || tab === 'reports') {
      const meta = page.locator('.record-meta').first()
      await expect(meta).toHaveCSS('display', 'flex')
      await expect(meta).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await expect(meta.locator('span:has(svg)')).toHaveCSS('align-items', 'center')
      expect(
        await meta.evaluate((el) => parseFloat(getComputedStyle(el).columnGap)),
      ).toBeGreaterThanOrEqual(5)
    }
    const insets = await page
      .locator(
        '.admin-page :is(.admin-entry, .ordered-item, .limit-row, article.member-row, .code-card):visible',
      )
      .evaluateAll((rows) =>
        rows.map((row) => {
          const style = getComputedStyle(row)
          return Math.min(parseFloat(style.paddingInlineStart), parseFloat(style.paddingInlineEnd))
        }),
      )
    for (const inset of insets) expect(inset, tab).toBeGreaterThanOrEqual(10)
    if ((tab === 'users' || tab === 'limits') && page.viewportSize()!.width >= 980) {
      const region = page.locator(tab === 'users' ? '.members' : '.rules-list')
      const drift = await region.evaluate((el) => {
        const center = (cell: Element) => {
          const rect = cell.getBoundingClientRect()
          return rect.left + rect.width / 2
        }
        const [head, row] = el.querySelectorAll('.member-row, .head, .limit-row')
        return Array.from(head.children, (h, i) => Math.abs(center(h) - center(row.children[i])))
      })
      expect(Math.max(...drift), tab).toBeLessThan(1)
    }
    const gaps = await page.locator('.guided-heading:visible').evaluateAll((headings) =>
      headings.map((h) => {
        const title = h.firstElementChild!.getBoundingClientRect()
        const icon = h.querySelector('.config-help svg')!.getBoundingClientRect()
        return [icon.left - title.right, Math.abs(icon.y + icon.height / 2 - title.y - title.height / 2)]
      }),
    )
    expect(gaps.length, tab).toBeGreaterThan(0)
    for (const [gap, dy] of gaps) {
      expect.soft(gap, tab).toBeGreaterThanOrEqual(0)
      expect.soft(gap, tab).toBeLessThan(9)
      expect.soft(dy, tab).toBeLessThan(1)
    }
    if (tab === 'site' && phone) {
      const fields = page.locator('.identity-fields')
      await expect(fields).toBeVisible()
      const shortRows = await fields
        .locator(':scope > *')
        .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height))
      expect(shortRows).toHaveLength(3)
      for (const height of shortRows) {
        expect(height).toBeGreaterThanOrEqual(44)
        expect(height).toBeLessThan(65)
      }
    }
    if (tab === 'site') {
      const y = await page
        .locator('.words textarea')
        .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().top))
      if (page.viewportSize()!.width > 760) expect.soft(Math.abs(y[0] - y[1])).toBeLessThan(1)
      await checkHelp('默认主题', '默认主题')
      await page.locator('[data-panel="guidance"] .el-collapse-item__header').click()
      await checkHelp('积分不足引导', '积分不足引导')
      await checkHelp('反馈入口', '反馈入口')
    }
    if (tab === 'stats') {
      await checkHelp('来源健康度', '来源健康度')
    }
    if (tab === 'users') {
      await expectLinkHover(page.locator('.member-actions .adjust').first())
      await expectLinkHover(page.locator('.member-actions .danger').first())
      await checkHelp('用户管理', '调整积分')
      await page.getByRole('button', { name: '调整积分', exact: true }).first().click()
      await checkHelp('调整积分', '调整积分')
    }
    if (tab === 'tools') {
      await checkHelp('分类标识与名称', '分类标识与名称')
      await page.getByRole('button', { name: '投稿设置', exact: true }).click()
      await checkHelp('每日投稿上限', '每日投稿上限')
    }
    if (tab === 'rankings') {
      await page.getByRole('button', { name: '编辑', exact: true }).last().click()
      if (page.viewportSize()!.width <= 720) {
        const preset = page.locator('dialog[open] summary').filter({ hasText: '从预设填写' })
        await expect(preset).toBeVisible()
        expect((await preset.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      }
      await checkHelp('显示与模板', '显示与模板')
      await checkHelp('搜索与趋势', '搜索与趋势')
    }
    if (tab === 'rules') await checkHelp('工具采纳奖励', '工具采纳奖励')
    if (tab === 'limits') await checkHelp('动态密钥输错上限', '动态密钥输错上限')
    if (tab === 'review') await checkHelp('工具管理', '候选稿与已发布版')
    if (tab === 'reports') {
      await checkHelp('举报处理', '核验链接')
      await page.getByRole('button', { name: '处理', exact: true }).click()
      await checkHelp('隐藏、删除与忽略', '隐藏、删除与忽略')
    }
    if (tab === 'codes') {
      await expectLinkHover(page.getByRole('button', { name: '改动记录', exact: true }))
      await expectLinkHover(page.locator('.code-actions .row-action.danger'))
      await expectLinkHover(page.locator('.records'))
      await page.getByRole('button', { name: /创建兑换码/ }).click()
      const points = page.getByRole('spinbutton', { name: '积分' })
      const original = await points.inputValue()
      await points.fill('27')
      await capture('issue')
      await checkHelp('领取次数', '领取次数')
      await expect(points).toHaveValue('27')
      await points.fill(original)
      await page.keyboard.press('Escape')
    }
  }
  expect(calls).toContain('GET /config/public')
})

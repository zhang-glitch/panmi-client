import jsQR from 'jsqr'
import type { Locator } from '@playwright/test'
import { selectScan } from '../fixtures/fields'
import { test, expect } from '../fixtures/portal'

// 用独立解码器读取显示尺寸下的实际像素，避免把数十万个数字逐项传出浏览器。
async function readShare(image: Locator) {
  await expect(image).toBeVisible()
  await expect(image).toBeInViewport({ ratio: 1 })
  const { width, data } = await image.evaluate((el: HTMLCanvasElement) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = el.clientWidth
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let bytes = ''
    for (let i = 0; i < pixels.length; i += 8192)
      bytes += String.fromCharCode(...pixels.subarray(i, i + 8192))
    return { width: canvas.width, data: btoa(bytes) }
  })
  return jsQR(new Uint8ClampedArray(Buffer.from(data, 'base64')), width, width)?.data
}

test('长联想列表反向选择时可见，筛选取消丢弃草稿并还焦', async ({ page, calls }) => {
  const items = Array.from({ length: 10 }, (_, i) => '星空摄影技巧与制作方法' + i)
  await page.route('**/api/search/suggest*', (route) => route.fulfill({ json: { items } }))
  await page.goto('/')
  const input = page.getByRole('combobox', { name: '搜索资料' })
  await input.fill('星空')
  await expect(page.getByRole('option')).toHaveCount(10)
  for (const [key, index] of [
    ['ArrowUp', 9],
    ['ArrowDown', 0],
  ] as const) {
    await input.press(key)
    await expect(page.getByRole('option', { selected: true })).toHaveText(items[index])
    await expect(page.getByRole('option').nth(index)).toBeInViewport({ ratio: 0.99 })
  }
  await input.press('Escape')
  await input.press('Enter')
  const trigger = page.locator('#diskBtn')
  await trigger.click()
  const chip = page.locator('.disk-chip').first()
  await expect(chip).toBeFocused()
  await chip.press('Space')
  await chip.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await expect(chip).toHaveAttribute('aria-pressed', 'false')
  if (page.viewportSize()!.width <= 720) await page.mouse.click(12, 18)
  else await input.click()
  await expect(chip).toHaveCount(0)
  expect(calls).toContain('GET /search')
})

test('搜索续页、确认解锁、举报及返回列表', async ({ page, calls }, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } })
  })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  const input = page.getByRole('combobox', { name: '搜索资料' })
  await input.fill('星空')
  await expect(page.getByRole('option', { name: '星空摄影指南' })).toBeVisible()
  await input.press('ArrowDown')
  await input.press('Enter')
  await expect(page.locator('.result')).toHaveCount(1)
  await expect(page.getByText('部分来源暂未返回', { exact: false })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '重新搜索' })).toHaveCount(0)
  await page.getByRole('button', { name: '重试', exact: true }).click()
  await expect(page.locator('.result')).toHaveCount(2)
  await page.getByRole('button', { name: '网盘类型' }).click()
  await page.locator('#diskMenu').getByRole('button', { name: '测试网盘' }).click()
  await page.getByRole('button', { name: '确定', exact: true }).click()
  await expect(page).toHaveURL(/type=drive/)
  await expect(page.getByText('夜景实拍')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  const details = page.getByRole('button', { name: '查看详情' }).first()
  await details.click()
  await page.getByRole('button', { name: '登录后查看' }).click()
  await selectScan(page)
  const unlock = page.getByRole('button', { name: '解锁链接' })
  await expect(unlock).toBeVisible()
  const scan = page.getByRole('button', { name: '扫码保存' })
  await expect(scan).toHaveCount(0)
  const unlockCount = () => calls.filter((key) => key === 'POST /resource/alpha/unlock').length
  expect(unlockCount()).toBe(0)
  await unlock.click()
  await page.getByRole('button', { name: '确认解锁' }).click()
  await expect(page.getByRole('link', { name: '打开网盘' })).toBeVisible()
  expect(unlockCount()).toBe(1)

  const access = page.locator('.shared-link .resource-actions')
  const actions = await access
    .locator(':scope > *:visible')
    .evaluateAll((items) => items.map((el) => el.getBoundingClientRect().top))
  const desktop = page.viewportSize()!.width > 720
  expect(actions).toHaveLength(desktop ? 4 : 3)
  expect(actions[1]).toBe(actions[2])
  expect(new Set(actions).size).toBe(page.viewportSize()!.width <= 560 ? 2 : 1)
  await page.screenshot({ path: info.outputPath('resource.png'), animations: 'disabled' })
  if (desktop) {
    await scan.dblclick({ delay: 40 })
    const dialog = page.getByRole('dialog', { name: '扫码保存' })
    const image = dialog.getByRole('img', { name: '测试网盘分享二维码' })
    expect(await readShare(image)).toBe('https://example.org/sample')
    await expect(dialog).toContainText('星空摄影指南')
    await expect(dialog).toContainText('demo')
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme })
      await page.screenshot({
        path: info.outputPath('save-' + colorScheme + '.png'),
        animations: 'disabled',
      })
    }
    const password = dialog.getByRole('button', { name: '复制提取码' })
    const passwordBox = await password.boundingBox()
    await dialog.getByRole('button', { name: '复制链接' }).click()
    await expect(dialog.getByRole('button', { name: '已复制链接' })).toBeVisible()
    expect(await password.boundingBox()).toEqual(passwordBox)
    await page.setViewportSize({ width: 721, height: 550 })
    await dialog.getByRole('button', { name: '放大二维码' }).click()
    // 26 字节为第 2 版，含白边共 33 格，窄平板也应整格放大。
    const zoomed = await image.evaluate((el) => el.clientWidth)
    expect(zoomed).toBeGreaterThan(330)
    expect(zoomed % 33).toBe(0)
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: info.project.use.viewport!.width, height: 850 })
    await expect(dialog).toHaveCount(0)
    await expect(scan).toBeFocused()
    await scan.click()
    await page.mouse.click(12, 18)
    await expect(dialog).toHaveCount(0)
    expect(unlockCount()).toBe(1)
  } else {
    await expect(scan).toBeHidden()
  }
  await page.getByRole('button', { name: '举报问题' }).click()
  const report = page.getByRole('button', { name: '提交举报' })
  await page.getByText('提取码错误', { exact: true }).click()
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    const background = colorScheme === 'light' ? 'rgb(38, 92, 170)' : 'rgb(48, 110, 175)'
    await expect(report).toHaveCSS('background-color', background)
    await expect(report).toHaveCSS('color', 'rgb(255, 255, 255)')
    await report.hover()
    await expect(report).toHaveCSS('background-color', background)
    await expect(report).toHaveCSS('box-shadow', /inset/)
    await expect(report).toHaveCSS('color', 'rgb(255, 255, 255)')
    await page.mouse.move(0, 0)
  }
  await page.getByText('其他', { exact: true }).click()
  await expect(page.getByRole('radio', { name: '其他' })).toBeChecked()
  await expect(report).toBeDisabled()
  await expect(report).toHaveCSS('opacity', '1')
  await page.getByLabel('问题说明').fill('样例说明')
  await page.screenshot({ path: info.outputPath('report.png'), animations: 'disabled' })
  await report.click()
  await expect(page.getByText('已举报，待处理')).toBeVisible()
  const back = page.getByRole('button', { name: '返回搜索' })
  await back.click()
  await expect(page.getByText('已解锁')).toBeVisible()
  await expect(page.getByText('夜景实拍')).toBeVisible()
  const searches = () => calls.filter((key) => key === 'GET /search').length
  const before = searches()
  await details.click()
  await expect(page.getByRole('link', { name: '打开网盘' })).toBeVisible()
  await back.click()
  await expect(details).toBeVisible()
  expect(searches()).toBe(before)
  expect(unlockCount()).toBe(1)
})

test('长链接整格放大、窄屏收起与按需加载', async ({ page, calls }) => {
  const initial = page.viewportSize()!
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  })
  const url =
    ('https://example.org/s/1234?x=%2F&test=' + 'ABcd012345'.repeat(110)).slice(0, 1019) + '#file'
  const tasks: string[] = []
  page.on('worker', (worker) => tasks.push(worker.url()))
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 'reader', role: 'user', nickname: '读者' } }),
  )
  await page.route('**/api/resource/alpha', (route) =>
    route.fulfill({
      json: {
        id: 'alpha',
        title: '初中全科知识清单资料（含真题解析与思维导图）七至九年级知识汇总',
        type: 'drive',
        source: '样例',
        isUnlocked: true,
        reportStatus: 'none',
        cost: 1,
      },
    }),
  )
  await page.route('**/api/resource/alpha/detail', (route) =>
    route.fulfill({ json: { url: '  ' + url + '  ', extractionCode: 'Ab12Cd34' } }),
  )
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/saveQr.worker-*.js', async (route) => {
    await gate
    await route.fallback()
  })
  await page.goto('/resource/alpha')
  const open = page.getByRole('link', { name: '打开网盘' })
  await expect(open).toHaveAttribute('href', url)
  const access = page.locator('.shared-link')
  await expect(access).not.toContainText(url)
  const pageCopy = access.getByRole('button', { name: '复制链接', exact: true })
  const code = access.getByRole('button', { name: '复制提取码', exact: true })
  await expect(access).not.toContainText('Ab12Cd34')
  await expect(code).toBeVisible()
  expect((await code.boundingBox())!.width).toBeCloseTo((await pageCopy.boundingBox())!.width, 0)
  for (const action of [open, pageCopy, code]) {
    const [color, background] = await action.evaluate((el) => {
      const style = getComputedStyle(el)
      return [style.color, style.backgroundColor]
    })
    await action.focus()
    await action.hover()
    await expect(action).toHaveCSS('color', color)
    await expect(action).toHaveCSS('background-color', background)
  }
  const manual = access.getByRole('textbox', { name: '分享链接' })
  await expect(manual).toHaveCount(0)
  await page.setViewportSize({ width: 721, height: 550 })
  await pageCopy.hover()
  await page.mouse.down()
  await expect(pageCopy).not.toHaveCSS('background-image', 'none')
  await page.mouse.up()
  await expect(pageCopy).toHaveCSS('background-image', 'none')
  await expect(manual).toBeFocused()
  await expect
    .poll(() =>
      manual.evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <=
          document.querySelector('#bottom')!.getBoundingClientRect().top,
      ),
    )
    .toBe(true)
  await expect(manual).toHaveValue(url)
  expect(await manual.evaluate((el: HTMLInputElement) => el.selectionEnd! - el.selectionStart!)).toBe(
    url.length,
  )
  await access.getByRole('button', { name: '返回', exact: true }).click()
  await expect(pageCopy).toBeFocused()
  await expect(manual).toHaveCount(0)
  expect(tasks).toHaveLength(0)
  expect(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some((r) => r.name.includes('saveQr.worker')),
    ),
  ).toBe(false)
  await page.setViewportSize(initial.width <= 720 ? { width: 1440, height: 850 } : initial)
  await page.getByRole('button', { name: '扫码保存' }).click()
  const dialog = page.getByRole('dialog', { name: '扫码保存' })
  const positions = () =>
    dialog.evaluate((el) =>
      [el, el.querySelector('.plain')!, el.querySelector('.copy-link')!].map((node) =>
        node.getBoundingClientRect().toJSON(),
      ),
    )
  await expect(dialog).toContainText('正在生成')
  expect(await dialog.evaluate((el) => el.matches(':modal'))).toBe(true)
  const pending = await positions()
  release()
  const image = dialog.locator('canvas')
  expect(await readShare(image)).toBe(url)
  await expect(dialog.getByRole('button', { name: '复制链接' })).toBeVisible()
  expect(await positions()).toEqual(pending)
  const before = await image.boundingBox()
  await dialog.getByRole('button', { name: '放大二维码' }).click()
  expect((await image.boundingBox())!.width).toBeGreaterThan(before!.width)
  expect(await readShare(image)).toBe(url)
  await page.setViewportSize({ width: 721, height: 550 })
  await expect(dialog.locator('.zoom')).toHaveCount(0)
  expect(await readShare(image)).toBe(url)
  const tablet = await image.boundingBox()
  await page.setViewportSize({ width: 844, height: 390 })
  await expect.poll(async () => (await image.boundingBox())!.width).toBeLessThan(tablet!.width)
  expect(await readShare(image)).toBe(url)
  await expect(dialog.getByRole('button', { name: '复制链接' })).toBeInViewport({ ratio: 1 })
  const landscape = await positions()
  const copy = dialog.getByRole('button', { name: '复制链接' })
  await copy.click()
  const field = dialog.getByRole('textbox', { name: '分享链接' })
  await expect(field).toBeFocused()
  await expect(field).toBeInViewport({ ratio: 1 })
  expect(
    await field.evaluate((el: HTMLInputElement) => el.value.slice(el.selectionStart!, el.selectionEnd!)),
  ).toBe(url)
  expect(await positions()).toEqual(landscape)
  await dialog.getByRole('button', { name: '返回' }).click()
  await expect(copy).toBeFocused()
  await page.setViewportSize({ width: 736, height: 320 })
  await expect.poll(() => dialog.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0)
  await expect(dialog.locator('.scan-password')).toBeInViewport({ ratio: 1 })
  expect(
    await dialog.evaluate(
      (el) =>
        el.getBoundingClientRect().bottom -
        el.querySelector('.scan-password')!.getBoundingClientRect().bottom,
    ),
  ).toBeGreaterThanOrEqual(14)
  expect(await readShare(image)).toBe(url)
  await page.setViewportSize({ width: 720, height: 550 })
  await expect(dialog).toHaveCount(0)
  await expect(open).toBeFocused()
  expect(tasks).toHaveLength(1)
  expect(calls).not.toContain('POST /resource/alpha/unlock')
})

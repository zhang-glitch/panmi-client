import { readFile } from 'node:fs/promises'
import { test, expect } from '../fixtures/portal'
test('趋势与搜索按模式展示，视图和个人模板共享结果，下载高清海报', async ({ page, calls }, info) => {
  await page.goto('/github?view=list')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(page.locator('li.content-card').first()).toContainText('+7')
  await page.getByLabel('编程语言').selectOption('go')
  await expect(page).toHaveURL(/language=go/)
  await expect(page.getByText('查询 API')).toHaveCount(0)
  await button('开发工具榜').click()
  await page.getByLabel('排行方式').selectOption('fork')
  await expect(page.locator('li.content-card').first()).toContainText(/31\s*Fork 数/)
  await expect(page.getByText('查询 API')).toHaveAttribute('target', '_blank')
  await expect(page.getByText('查询 API')).toHaveAttribute('href', /C%2B%2B/)
  const before = calls.length
  await page.getByLabel('海报模板').selectOption('forest')
  await expect(page.locator('.poster canvas')).toHaveAttribute('height', '3690')
  await expect(page.locator('.poster canvas')).toHaveAttribute('width', '1620')
  const width = page.viewportSize()!.width
  for (const target of width === 980 ? [900, 901, 980] : [width]) {
    await page.setViewportSize({ width: target, height: 850 })
    const poster = (await page.locator('.poster').boundingBox())!
    const actions = (await page.locator('.rank-info').boundingBox())!
    if (target > 900) expect(actions.x).toBeGreaterThan(poster.x + poster.width)
    else expect(actions.y).toBeGreaterThan(poster.y + poster.height)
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
  await button('恢复默认').click()
  await expect(page.locator('.poster canvas')).toHaveAttribute('height', '3570')
  expect(calls).toHaveLength(before)
})

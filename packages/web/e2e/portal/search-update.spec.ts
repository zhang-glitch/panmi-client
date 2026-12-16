import { test, expect } from '../fixtures/portal'

test('部分返回先显示原列表，确认更新后切换，更新游标不进入地址栏', async ({ page, calls }, info) => {
  const requests: string[] = []
  const row = (n: number) => ({
    id: String(n),
    title: '星空摄影 ' + n,
    type: 'drive',
    source: '示例来源',
    isUnlocked: false,
  })
  const items = Array.from({ length: 20 }, (_, i) => row(i + 1))
  await page.route('**/api/search?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    const step = params.get('cursor') || params.get('supplement') || ''
    requests.push(step)
    if (step === 'auto')
      return route.fulfill({ json: { items, partial: true, nextCursor: 'old', supplement: 'ticket' } })
    if (step === 'ticket')
      return route.fulfill({ json: { items: [], partial: true, added: 1, updateCursor: 'fresh' } })
    if (step === 'fresh')
      return route.fulfill({
        json: { items: [row(21), ...items.slice(0, 19)], partial: false, nextCursor: 'tail' },
      })
    return route.fulfill({ json: { items: [row(20)], partial: false } })
  })
  await page.goto('/search?keyword=stars')
  const button = page.getByRole('button', { name: '查看更新' })
  await expect(button).toBeVisible()
  const first = page.locator('.result h3').first()
  await expect(first).toHaveText('星空摄影 1')
  expect(requests).toEqual(['auto', 'ticket'])
  if ([375, 1440].includes(page.viewportSize()!.width))
    await page.screenshot({ path: info.outputPath('supplement.png') })
  await button.click()
  await expect(first).toHaveText('星空摄影 21')
  await expect(button).toHaveCount(0)
  await page.locator('.end').scrollIntoViewIfNeeded()
  await expect(page.locator('.result')).toHaveCount(21)
  expect(requests).toEqual(['auto', 'ticket', 'fresh', 'tail'])
  expect(page.url()).not.toMatch(/ticket|fresh|cursor/)
  expect(calls.some((value) => value.endsWith('/unlock'))).toBe(false)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

import { test, expect } from '../fixtures/portal'
import { gift } from '../../tests/fixtures/admin'

// 无头浏览器默认隐藏滚动条，会漏掉组件库重复扣宽的问题。
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

test('列表滚动后打开编辑、嵌套确认和停用弹窗，侧栏位置和列表宽度保持不变', async ({ page, calls }) => {
  await page.route('/api/me', (r) =>
    r.fulfill({ json: { id: 'admin', nickname: '测试', role: 'admin' } }),
  )
  const items = Array.from({ length: 12 }, (_, i) => ({ ...gift, id: 'code-' + i }))
  await page.route('/api/admin/redeem-codes*', (r) => r.fulfill({ json: { items } }))
  await page.goto('/admin/codes')
  const row = page.locator('.code-card').nth(4)
  const edit = row.getByRole('button', { name: '编辑' })
  await edit.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await expect(edit).toBeInViewport()
  const layout = () =>
    page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      return {
        scroll: window.scrollY,
        sidebar: rect('.admin-directory').top,
        width: rect('.code-card').width,
        left: rect('.code-card').left,
      }
    })
  const before = await layout()
  expect(before.scroll).toBeGreaterThan(0)
  const editor = page.locator('dialog.admin-dialog')
  const confirm = page.locator('.app-confirm')
  const root = page.locator('html')
  const unlocked = await root.evaluate((el) => getComputedStyle(el).overflowY)
  const checkLocked = async () => {
    await expect(root).toHaveCSS('overflow-y', 'hidden')
    expect(await layout()).toEqual(before)
  }

  await edit.click()
  await expect(editor).toBeVisible()
  await checkLocked()
  await editor.getByRole('spinbutton').first().fill('11')
  await page.keyboard.press('Escape')
  await expect(confirm).toBeVisible()
  await checkLocked()
  await confirm.getByRole('button', { name: '继续编辑' }).click()
  await expect(confirm).toHaveCount(0)
  await checkLocked()
  await editor.getByRole('spinbutton').first().fill(String(gift.points))
  await page.keyboard.press('Escape')
  await expect(editor).toHaveCount(0)
  await expect(root).toHaveCSS('overflow-y', unlocked)
  expect(await layout()).toEqual(before)

  await row.getByRole('button', { name: '停用' }).click()
  await expect(confirm).toBeVisible()
  await checkLocked()
  await page.keyboard.press('Escape')
  await expect(confirm).toHaveCount(0)
  await expect(root).toHaveCSS('overflow-y', unlocked)
  expect(await layout()).toEqual(before)
  expect(calls.every((call) => call.startsWith('GET '))).toBe(true)
})

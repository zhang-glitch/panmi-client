import { test, expect } from '../fixtures/portal'

test('文章原画失败后反复进出章节，隐藏的前景不再请求原画', async ({ page, calls }) => {
  let requests = 0
  await page.route('**/notes-*.webp', (route) => {
    requests++
    return route.abort()
  })
  await page.goto('/about')
  await expect(page.locator('.rig.loaded .head')).toBeVisible()
  for (let i = 0; i < 2; i++) {
    await page.locator('.prop.notes').click()
    await expect(page.locator('.static-portrait')).toBeVisible()
    await expect(page.locator('.portrait .front')).toHaveCount(0)
    await page.locator('.chapter.notes .return').click()
    await expect(page.locator('.rig.loaded .head')).toBeVisible()
  }
  expect(requests).toBe(1)
})

test('章节原画失败时使用静态头像，不遮挡作品内容，暂停后仍可切换', async ({ page, calls }, info) => {
  await page.route(/\/work(?:-[^/]+)?\.webp$/, (route) => route.abort())
  await page.goto('/about')
  await expect(page.locator('.rig.loaded .head')).toBeVisible()
  await page.locator('.prop.work').click()
  const fallback = page.locator('.static-portrait')
  await expect(fallback).toBeVisible()
  await expect(page.locator('.head canvas')).toHaveCount(0)
  await expect(page.locator('.chapter.work .story')).toBeVisible()
  const actions = page.locator('.chapter.work .actions > *')
  await expect(actions).toHaveCount(2)
  for (const action of await actions.all())
    await expect(action).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const heights = await actions.evaluateAll((nodes) => nodes.map((node) => node.clientHeight))
  expect(heights[0]).toBe(heights[1])
  if (page.viewportSize()!.width <= 720)
    await expect(page.locator('footer nav .chapter-name:visible')).toHaveCount(5)
  const controls = await page.locator('footer button:visible').evaluateAll((buttons) =>
    buttons.map((button) => ({
      ...button.getBoundingClientRect().toJSON(),
      arrow: button.matches('.arrows button'),
    })),
  )
  for (const [i, rect] of controls.entries()) {
    if (rect.arrow && page.viewportSize()!.width <= 620) expect(rect.height).toBe(40)
    else expect(rect.height).toBeGreaterThanOrEqual(44)
    if (i) expect(rect.left).toBeGreaterThanOrEqual(controls[i - 1].right - 1)
  }
  await page.locator('.motion').click()
  await expect(fallback).toBeVisible()
  await page.screenshot({ path: info.outputPath('fallback.png'), animations: 'disabled' })
  const avatar = (await fallback.boundingBox())!
  const story = (await page.locator('.chapter.work .story').boundingBox())!
  expect(avatar.y + avatar.height <= story.y || avatar.x >= story.x + story.width).toBe(true)
  await page.locator('.chapter.work .return').click()
  await expect(fallback).toHaveCount(0)
  await expect(page.locator('.rig.loaded .head')).toBeVisible()
})

import { test, expect } from '../fixtures/portal'

test('章节原画失败时使用静态头像，不遮挡作品内容，暂停后仍可切换', async ({ page, calls }, info) => {
  await page.route('**/work-*.webp', (route) => route.abort())
  await page.goto('/about')
  await expect(page.locator('.rig.loaded .head')).toBeVisible()
  await page.locator('.prop.work').click()
  const fallback = page.locator('.static-portrait')
  await expect(fallback).toBeVisible()
  await expect(page.locator('.head canvas')).toHaveCount(0)
  await expect(page.locator('.chapter.work .story')).toBeVisible()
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

import type { Page } from '@playwright/test'

export async function choose(page: Page, name: string, value: string) {
  const mobile = page.locator('button.mobile-picker[aria-label^="' + name + '，"]')
  if (await mobile.count()) {
    await mobile.click()
    await page
      .getByRole('dialog', { name, exact: true })
      .locator('[data-value="' + value + '"]')
      .click()
    return
  }
  await page
    .getByRole('combobox', { name, exact: true })
    .locator('xpath=ancestor::div[contains(@class,"el-select__wrapper")]')
    .click()
  await page.locator(`.app-picker:visible [role=option][data-value="${value}"]`).click()
}

// 工具库在手机上暂存选择，按「应用筛选」才发起查询。桌面直接点横栏。
export async function toggleToolTag(page: Page, tag: string) {
  if (page.viewportSize()!.width <= 720) {
    await page.getByRole('button', { name: '筛选排序' }).click()
    const sheet = page.getByRole('dialog', { name: '筛选排序' })
    await sheet.getByRole('button', { name: '#' + tag, exact: true }).click()
    await sheet.getByRole('button', { name: '应用筛选' }).click()
  } else {
    await page
      .locator('.tags')
      .getByRole('button', { name: '# ' + tag, exact: true })
      .click()
  }
}

export async function selectScan(page: Page) {
  if (page.viewportSize()!.width <= 720)
    await page.getByRole('button', { name: '微信扫码', exact: true }).click()
}

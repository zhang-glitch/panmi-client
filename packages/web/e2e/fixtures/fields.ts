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

export async function selectScan(page: Page) {
  if (page.viewportSize()!.width <= 720)
    await page.getByRole('button', { name: '微信扫码', exact: true }).click()
}

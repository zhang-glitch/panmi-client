import type { Page } from '@playwright/test'

export async function choose(page: Page, name: string, value: string) {
  await page
    .getByRole('combobox', { name, exact: true })
    .locator('xpath=ancestor::div[contains(@class,"el-select__wrapper")]')
    .click()
  await page.locator(`.app-picker:visible [role=option][data-value="${value}"]`).click()
}

import { expect, type Locator, type Page } from '@playwright/test'

// 直接量标签和输入框，避免把无横向溢出但仍留有空行的布局判为通过。
export async function expectPhoneFields(inputs: Locator, inlineFrom = 360) {
  const width = inputs.page().viewportSize()!.width
  if (width > 720) return
  const fields = await inputs.evaluateAll((els) =>
    els.map((el) => ({
      label: el.closest('label')!.querySelector('span')!.getBoundingClientRect().toJSON(),
      box: el.getBoundingClientRect().toJSON(),
    })),
  )
  expect(fields.length).toBeGreaterThan(0)
  for (const { label, box } of fields) {
    expect(label.left).toBeCloseTo(fields[0].label.left, 0)
    expect(box.left).toBeCloseTo(fields[0].box.left, 0)
    if (width < inlineFrom) expect(box.top).toBeGreaterThanOrEqual(label.bottom)
    else {
      expect(box.left).toBeGreaterThan(label.right)
      expect(Math.abs(label.y + label.height / 2 - (box.y + box.height / 2))).toBeLessThan(1)
    }
  }
}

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

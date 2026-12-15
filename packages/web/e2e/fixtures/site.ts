import type { Page, TestInfo } from '@playwright/test'
import { expect } from './portal'
import { config } from '../../tests/fixtures/portal'
import { publicCodes, siteConfig, notice, qrRows } from '../../tests/fixtures/site'
import type { AdminNotice, SiteFields } from '@/api/admin/site'

// 在浏览器本地绘制无跳转目标的测试图案，使用真实 PNG 验证解码和 multipart 上传。
export async function fixture(page: Page, count: number) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 330
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 330, 330)
    for (let i = 4; i < 29; i++)
      for (let j = 4; j < 29; j++) {
        ctx.fillStyle = '#102942'
        if ((i * 31 + j * 17 + i * j) % 11 < 5) ctx.fillRect(i * 10, j * 10, 10, 10)
      }
    for (const [x, y] of [
      [40, 40],
      [220, 40],
      [40, 220],
    ])
      for (const n of [-1, 0, 1, 2]) {
        ctx.fillStyle = n % 2 ? 'white' : '#102942'
        ctx.fillRect(x + 10 * n, y + 10 * n, 70 - 20 * n, 70 - 20 * n)
      }
    return canvas.toDataURL().split(',')[1]
  })
  const png = Buffer.from(data, 'base64')
  const state = {
    site: { ...siteConfig, qrCodes: qrRows(count) } as SiteFields,
    notes: [notice],
    uploads: 0,
    saves: 0,
    reads: 0,
  }
  await page.route('**/api/config/public', (r) =>
    r.fulfill({
      json: { ...config, site: { ...state.site, qrCodes: publicCodes(state.site.qrCodes) } },
    }),
  )
  await page.route('**/api/qr-images/*', (r) => {
    state.reads++
    return r.fulfill({ body: png, contentType: 'image/png' })
  })
  await page.route('**/api/notices', (r) =>
    r.fulfill({ json: { items: state.notes.filter((n) => n.published) } }),
  )
  async function admin() {
    await page.route('**/api/me', (r) =>
      r.fulfill({ json: { id: 'admin', nickname: '测试', role: 'admin' } }),
    )
    await page.route('**/api/admin/config/site_config', (r) => {
      const req = r.request()
      if (req.method() === 'PUT') {
        expect(req.headers()['if-match']).toBe('"3"')
        state.site = req.postDataJSON().value
        state.saves++
      }
      return r.fulfill({
        json: { ...state.site, key: 'site_config' },
        headers: { ETag: state.saves ? '"4"' : '"3"', 'X-Config-State': 'applied' },
      })
    })
    await page.route('**/api/admin/qr-images', (r) => {
      const req = r.request()
      expect(req.headers()['content-type']).toContain('multipart/form-data; boundary=')
      expect(req.headers()['idempotency-key']).toBeTruthy()
      expect(req.postDataBuffer()!.includes(png)).toBe(true)
      state.uploads++
      return r.fulfill({
        json: {
          imageKey: 'uploaded.png',
          previewUrl: '/api/qr-images/uploaded.png',
          width: 330,
          height: 330,
          bytes: png.length,
        },
      })
    })
    await page.route('**/api/admin/notices', (r) => {
      const req = r.request()
      if (req.method() === 'GET') return r.fulfill({ json: { items: state.notes } })
      expect(req.headers()['idempotency-key']).toBeTruthy()
      const next: AdminNotice = { ...req.postDataJSON(), id: 'created', revision: 0 }
      state.notes.unshift(next)
      return r.fulfill({ json: next })
    })
  }
  return { state, png, admin }
}
export async function capture(page: Page, info: TestInfo, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (![375, 1440].includes(page.viewportSize()!.width)) return
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
    await page.screenshot({
      path: info.outputPath(name + (colorScheme === 'dark' ? '-dark' : '') + '.png'),
      animations: 'disabled',
    })
  }
}

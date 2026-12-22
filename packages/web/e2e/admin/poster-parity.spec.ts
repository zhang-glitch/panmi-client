import { choose } from '../fixtures/fields'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { Locator } from '@playwright/test'
import { test, expect } from '../fixtures/portal'
import { sheet, repo } from '../../tests/fixtures/ranking'
import { toolConfig, trend } from '../../tests/fixtures/admin'

// 独立的导出尺寸基准，避免渲染器与断言共用同一份布局计算。
const heights = {
  launch: 3540,
  paper: 3480,
  cosmos: 3360,
  forest: 3690,
  ocean: 3300,
  amber: 3510,
  cloud: 3480,
  host: 3690,
  code: 3570,
  office: 3510,
}
async function digest(canvas: Locator, height: number) {
  await expect(canvas.locator('..').locator('..')).toHaveAttribute('aria-busy', 'false', {
    timeout: 20000,
  })
  await expect(canvas).toHaveAttribute('width', '1620')
  await expect(canvas).toHaveAttribute('height', String(height))
  return canvas.evaluate(async (el) => {
    const png = await new Promise<Blob>((resolve) =>
      (el as HTMLCanvasElement).toBlob((blob) => resolve(blob!)),
    )
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await png.arrayBuffer())))
  })
}

test('同一榜单十套模板的门户、下载及管理草稿画面逐一相同', async ({ page, viewport, calls }) => {
  test.setTimeout(150000)
  // 预览和导出都能在缺图时降级，需单独确认构建产物提供了全部正式素材。
  const artwork = new Set<string>()
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname
    if (
      path.startsWith('/ranking-art/') &&
      response.ok() &&
      response.headers()['content-type']?.startsWith('image/png')
    )
      artwork.add(path)
  })
  const count = viewport!.width <= 375 ? 1 : viewport!.width <= 980 ? 3 : 10
  const data = {
    ...sheet,
    name: trend.name,
    items: Array.from({ length: count }, (_, i) => ({
      ...repo,
      avatarUrl: null,
      name: 'sample-' + i,
      url: repo.url + i,
      usage: '这是供跨端画面复核的长用途说明，包含中文与 English 以及六位数指标',
    })),
  }
  await page.route('**/api/github/rankings/weekly/results*', (r) => r.fulfill({ json: data }))
  await page.goto('/github')
  if (viewport!.width <= 900) await page.getByRole('button', { name: '筛选与模板' }).click()
  const pngs = new Map<string, number[]>()
  for (const [template, full] of Object.entries(heights)) {
    await choose(page, '海报模板', template)
    const height = full - (10 - count) * 210
    const png = await digest(page.locator('.poster canvas'), height)
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: '保存 PNG' }).click()
    const bytes = await readFile(await (await download).path())
    expect(Array.from(createHash('sha256').update(bytes).digest())).toEqual(png)
    pngs.set(template, png)
  }
  expect(artwork.has('/ranking-art/github-ink.png')).toBe(true)
  expect(artwork.size).toBe(Object.keys(heights).length + 1)
  await page.route('**/api/me', (r) =>
    r.fulfill({ json: { id: 'test-admin', role: 'admin', nickname: '测试' } }),
  )
  await page.route('**/api/admin/config/tool_config', (r) =>
    r.fulfill({ json: toolConfig, headers: { ETag: '"1"' } }),
  )
  await page.route('**/api/admin/**/preview', (r) => r.fulfill({ json: data }))
  await page.goto('/admin/rankings')
  await page.getByRole('button', { name: '编辑', exact: true }).first().click()
  await expect(page.locator('dialog .app-select')).toContainText('朝霞发射场')
  await page.getByRole('button', { name: '试查预览' }).click()
  for (const [template, full] of Object.entries(heights)) {
    await choose(page, '默认模板', template)
    expect(await digest(page.locator('dialog canvas'), full - (10 - count) * 210), template).toEqual(
      pngs.get(template),
    )
  }
  expect(calls).not.toContain('PUT /admin/config/tool_config')
})

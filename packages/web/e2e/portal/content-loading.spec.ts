import { expect, test } from '../fixtures/portal'

// 确保请求一直未返回，量取图标所在行相对当前内容列的位置，排除底部导航。
const pages = [
  ['/github', '/github/rankings/weekly/results', '.rank-output'],
  ['/github?view=list', '/github/rankings/weekly/results', '.rank-output'],
  ['/search?keyword=example', '/search', '.initial-search'],
  ['/tools', '/tools', '.catalog-results'],
  ['/resource/alpha', '/resource/alpha', '.resource-card'],
  ['/account?tab=favorites', '/tools/favorites', '.record-footer.initial-load'],
  ['/admin/users', '/admin/users', '.page-status'],
]

for (const [url, api, area] of pages) {
  test('首屏加载在内容区居中 ' + url, async ({ page, calls }, info) => {
    if (url.startsWith('/account') || url.startsWith('/admin')) {
      await page.route('**/api/me', (route) =>
        route.fulfill({ json: { id: 'reader', nickname: '用户', role: 'admin' } }),
      )
    }
    let release!: () => void
    const wait = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route(
      (target) => target.pathname === '/api' + api,
      async (route) => {
        await wait
        if (url.startsWith('/admin')) return route.fulfill({ json: { items: [] } })
        await route.fallback()
      },
    )
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      const content = page.locator(area)
      const loading = content.locator('.brand-loading')
      await expect(loading).toBeVisible()
      await expect
        .poll(() =>
          content.evaluate((el) => {
            const region = el.getBoundingClientRect()
            const icon = el.querySelector('.brand-loading .seek')!.getBoundingClientRect()
            const top = region.top + parseFloat(getComputedStyle(el).paddingTop)
            const bottom = innerHeight - (document.getElementById('bottom')?.offsetHeight ?? 0)
            return Math.abs(icon.top + icon.height / 2 - (top + bottom) / 2)
          }),
        )
        .toBeLessThan(5)
      if (url.startsWith('/github')) {
        const desktop = page.viewportSize()!.width > 900
        await expect(page.locator('.rank-controls')).toBeVisible({ visible: !desktop })
        const box = (await content.boundingBox())!
        const stage = (await page.locator('.rank-stage').boundingBox())!
        expect(Math.abs(box.width - stage.width)).toBeLessThan(1)
        const text = await loading.evaluate((el) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          return range.getBoundingClientRect().toJSON()
        })
        expect(Math.abs(stage.x + stage.width / 2 - (text.x + text.width / 2))).toBeLessThan(6)
        if (url === '/github')
          await page.screenshot({ path: info.outputPath('github-loading.png'), animations: 'disabled' })
      }
    } finally {
      release()
    }
    await expect(page.locator(area + ' .brand-loading')).toHaveCount(0)
    if (url.startsWith('/github')) await expect(page.locator('.rank-controls')).toBeVisible()
  })
}

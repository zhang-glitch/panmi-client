import { test, expect } from '../fixtures/portal'

test('补齐静默更新分类数量，查看全部可读取最新结果', async ({ page }) => {
  const requests: string[] = []
  const row = (n: number) => ({
    id: String(n),
    title: '星空摄影 ' + n,
    type: 'drive',
    source: '示例来源',
    isUnlocked: false,
  })
  await page.route('**/api/search?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    const done = params.has('poll')
    const filtered = params.has('type')
    requests.push(params.toString())
    return route.fulfill({
      json: {
        snapshot: 'same',
        grouped: !filtered,
        running: !done && !filtered,
        items: filtered ? [row(21), row(1)] : [row(1)],
        typeCounts: { drive: done || filtered ? 21 : 1 },
        total: done || filtered ? 21 : 1,
      },
    })
  })
  await page.goto('/search?keyword=stars')
  await expect(page.locator('.drive-heading small')).toHaveText('1')
  await expect(page.locator('.drive-heading small')).toHaveText('21')
  await expect(page.getByText('查看更新')).toHaveCount(0)
  await page.locator('.drive-heading button').click()
  await expect(page.locator('.result h3').first()).toHaveText('星空摄影 21')
  expect(requests[2]).toContain('snapshot=same')
  expect(page.url()).not.toContain('snapshot')
})

test('后台尚未结束时点查看全部，立即展示晚到资源且不重复首搜', async ({ page }) => {
  const hits: URLSearchParams[] = []
  await page.route('**/api/search?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    hits.push(params)
    if (params.has('poll')) return route.fulfill({json:{items:[],running:true,partial:true,snapshot:'ongoing'}})
    const filtered = params.has('type')
    const ids = filtered ? [5, 1, 2, 3, 4] : [1, 2, 3]
    return route.fulfill({json:{
      running:true,partial:true,grouped:!filtered,snapshot:'ongoing',
      typeCounts:{drive:filtered?5:4},total:filtered?5:4,
      items:ids.map(id=>({id:String(id),type:'drive',title:'摄影教程 '+id,source:'示例来源',isUnlocked:false})),
    }})
  })
  await page.goto('/search?keyword=photo')
  await expect(page.locator('.drive-heading small')).toHaveText('4')
  await page.locator('.drive-heading button').click()
  await expect(page.locator('.result h3').first()).toHaveText('摄影教程 5')
  await expect(page.locator('.result h3')).toHaveCount(5)
  await expect(page.getByText('没有更多了')).toHaveCount(0)
  expect(hits.filter(q=>!q.has('snapshot'))).toHaveLength(1)
  expect(hits.find(q=>q.has('type'))?.get('snapshot')).toBe('ongoing')
})

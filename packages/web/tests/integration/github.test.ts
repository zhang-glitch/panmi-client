// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { test, expect, vi } from 'vitest'
import { useSiteStore } from '@/stores/site'
import GithubView from '@/views/portal/github/GithubView.vue'
import { setupWeb } from '../setup'
import { config } from '../fixtures/portal'
import { sheet } from '../fixtures/ranking'
import { mockHttp } from '../mocks/http'
setupWeb()
async function open(legacy = false) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/github', component: GithubView }],
  })
  await router.push('/github?board=hidden&view=list')
  const site = useSiteStore()
  site.config = {
    ...config,
    tools: {
      ...config.tools,
      githubRankingVersion: legacy ? undefined : 2,
      githubBoards: [
        { id: 'trend', name: '趋势', source: 'trending', template: 'launch' },
        { id: 'dev', name: '开发' },
      ],
    },
  }
  const http = mockHttp()
  http.reply({ ...sheet, stale: true })
  const view = mount(GithubView, { global: { plugins: [router], stubs: { RankingPoster: true } } })
  await flushPromises()
  return { view, router, ...http }
}
test('榜单切换条件与视图同步地址，模板不请求数据，停用项自动刷新配置', async () => {
  const { view, reply, request, fetchMock, router } = await open()
  expect(view.text()).toContain('原榜单已停用')
  expect(view.get('.rank-controls').text()).toContain('保存 PNG')
  expect(view.get('.rank-output').find('ol').exists()).toBe(true)
  expect(request(0).path).toContain('mode=trend&period=weekly&language=all')
  const change = async (label: string, value: string, period: string) => {
    reply({ ...sheet, period })
    await view.get('[aria-label=' + label + ']').setValue(value)
    await flushPromises()
  }
  await change('编程语言', 'go', 'weekly')
  expect(router.currentRoute.value.query.language).toBe('go')
  await change('统计周期', 'monthly', 'monthly')
  expect(request(2).path).toContain('period=monthly')
  await view.findAll('.quiet')[0].trigger('click')
  await flushPromises()
  expect(view.find('ranking-poster-stub').exists()).toBe(true)
  await view.findAll('.quiet')[1].trigger('click')
  await flushPromises()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error()
  })
  await view.get('[aria-label=海报模板]').setValue('forest')
  await flushPromises()
  expect(view.text()).toContain('本次选择')
  await view.get('button.link').trigger('click')
  expect(fetchMock).toHaveBeenCalledTimes(3)
  reply({ ...sheet, language: null, period: 'lastWeek' })
  await view.get('.chip:last-child').trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.language).toBeUndefined()
  await change('排行方式', 'active', 'day7')
  expect(view.text()).toContain('按推送时间筛选')
  await change('排行方式', 'total', 'all')
  expect(request(5).path).toContain('mode=total&period=all')
  reply({ ...sheet, items: [], stale: true })
  await router.push('/github?board=dev&mode=fork')
  await flushPromises()
  reply({}, 400)
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(view.text()).toContain('请检查榜单筛选条件')
  reply({}, 404)
  reply({ ...config, tools: { ...config.tools, githubBoards: [] } })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(view.text()).toContain('暂无公开榜单')
})
test('旧版过滤趋势项，累计只带周期，缓存提示可重试', async () => {
  const { view, reply, request } = await open(true)
  expect(request(0).path).toBe('/api/github/rankings/dev?period=lastWeek')
  reply({ ...sheet, period: 'all', items: [], stale: true })
  await view.get('[aria-label=统计周期]').setValue('all')
  await flushPromises()
  expect(request(1).path).toBe('/api/github/rankings/dev?period=all')
  reply({ ...sheet, period: 'all', items: [] })
  await view.get('p.warning button, p button.link').trigger('click')
  await flushPromises()
  expect(request(2).path).toBe(request(1).path)
})

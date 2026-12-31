// @vitest-environment jsdom
import { choose } from '../fields'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { test, expect, vi } from 'vitest'
import { useSiteStore } from '@/stores/site'
import GithubView from '@/views/portal/github/GithubView.vue'
import { setupWeb, stubDialogs } from '../setup'
import { config } from '../fixtures/portal'
import { sheet } from '../fixtures/ranking'
import { mockHttp } from '../mocks/http'
vi.mock('@/modules/github/poster/renderer', () => ({
  renderPoster: async () => document.createElement('canvas'),
}))
setupWeb()
async function open() {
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
      githubBoards: [
        { id: 'trend', name: '趋势', source: 'trending', template: 'launch' },
        { id: 'dev', name: '开发', source: 'search', template: 'paper' },
      ],
    },
  }
  const http = mockHttp()
  http.reply({ ...sheet, stale: true })
  const view = mount(GithubView, { global: { plugins: [router] } })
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
    await choose(view, value, label)
    await flushPromises()
  }
  await change('编程语言', 'go', 'weekly')
  expect(router.currentRoute.value.query.language).toBe('go')
  await change('统计周期', 'monthly', 'monthly')
  expect(request(2).path).toContain('period=monthly')
  await view.findAll('.quiet')[0].trigger('click')
  await flushPromises()
  expect(view.find('.poster canvas').exists()).toBe(true)
  await view.findAll('.quiet')[1].trigger('click')
  await flushPromises()
  expect(view.find('[aria-label=海报模板]').exists()).toBe(false)
  await view.get('.switcher [aria-pressed=true]').trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.view).toBe('list')
  await view.findAll('.quiet')[0].trigger('click')
  await flushPromises()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error()
  })
  await choose(view, 'forest', '海报模板')
  await flushPromises()
  expect(view.text()).toContain('本次选择')
  const reset = view.get('.theme-label button')
  expect(reset.text()).toBe('恢复默认')
  await reset.trigger('click')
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
test('缓存提示重试沿用同一榜单与筛选参数', async () => {
  const { view, reply, request } = await open()
  reply({ ...sheet, items: [] })
  await view.get('p.warning button, .rank-controls .retry-note button').trigger('click')
  await flushPromises()
  expect(request(1).path).toBe(request(0).path)
})

test('手机榜单弹窗切换时更新当前榜单，关闭面板不发起新查询', async () => {
  stubDialogs()
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: true }))
  const { view, router, reply, fetchMock } = await open()
  const site = useSiteStore()
  const current = site.config!
  const list = current.tools.githubBoards
  site.config = {
    ...current,
    tools: {
      ...current.tools,
      githubBoards: [...list, { ...list[0], id: 'extra1' }, { ...list[1], id: 'extra2' }],
    },
  }
  await view.vm.$nextTick()
  const toggle = view.get('.all-boards')
  await toggle.trigger('click')
  await view.get('.phone-sheet .plain').trigger('click')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await toggle.trigger('click')
  reply({ ...sheet, id: 'extra2' })
  await view.findAll('.board-options button')[3].trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.board).toBe('extra2')
  expect(view.find('.phone-sheet').exists()).toBe(false)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

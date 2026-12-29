// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { vi } from 'vitest'
import { KeepAlive, h, ref } from 'vue'
import { templates } from '@/modules/github/ranking'
import RankingControls from '@/views/portal/github/components/RankingControls.vue'
import { expect, test } from 'vitest'
import GithubView from '@/views/portal/github/GithubView.vue'
import { useSiteStore } from '@/stores/site'
import { config } from '../../fixtures/portal'
import { setupWeb } from '../../setup'
import { mockHttp } from '../../mocks/http'

vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({}) }))
setupWeb()
test('失败后重试当前榜单，缓存提示与空列表可以同时展示', async () => {
  const { reply, request } = mockHttp()
  useSiteStore().config = config
  reply({ message: '榜单不可用' }, 503)
  const view = mount(GithubView)
  await flushPromises()
  expect(view.get('.end').text()).toContain('榜单不可用')
  reply({ items: [], stale: true, fetchedAt: '2026-12-15', period: 'lastWeek' })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(1).path).toBe(request(0).path)
  expect(view.text()).toContain('正在展示缓存榜单')
  expect(view.get('.end').text()).toContain('暂无结果')
})

test('站点加载和失败、榜单展开、模板首尾循环及缩略图降级', async () => {
  const site = useSiteStore()
  const view = mount(GithubView)
  expect(view.find('.brand-loading').exists()).toBe(true)
  site.failed = true
  await view.vm.$nextTick()
  expect(view.find('.brand-loading').exists()).toBe(false)
  mockHttp().reply({ items: [], fetchedAt: '2026-12-15' })
  const boards = Array.from({ length: 4 }, (_, i) => ({
    id: 'board' + i,
    name: '榜' + i,
    source: 'search' as const,
    template: 'paper',
  }))
  site.config = { ...config, tools: { ...config.tools, githubBoards: boards } }
  await flushPromises()
  expect(view.get('.boards').classes()).toContain('collapsed')
  await view.get('.all-boards').trigger('click')
  expect(view.get('.boards').classes()).not.toContain('collapsed')
  const controls = view.getComponent(RankingControls)
  await controls.get('.show-settings').trigger('click')
  expect(controls.get('#rank-settings').classes()).toContain('expanded')
  const img = controls.get<HTMLImageElement>('.swatch img')
  await img.trigger('error')
  expect(img.element.hidden).toBe(true)
  const themes = Object.keys(templates)
  const current = controls.props('selected')
  const index = themes.indexOf(current)
  await controls.get('[title=上一个模板]').trigger('click')
  expect(controls.emitted('choose')![0]).toEqual([themes.at(index - 1)])
  await controls.get('[title=下一个模板]').trigger('click')
  expect(controls.emitted('choose')![1]).toEqual([current])
})
test('缓存页一分钟内复用，过期返回刷新，临时错误保留旧榜单，权限失败清除', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const { reply, fetchMock } = mockHttp()
  useSiteStore().config = config
  reply({ items: [], fetchedAt: '2026-12-15' })
  const show = ref(true)
  const view = mount({ render: () => h(KeepAlive, () => (show.value ? h(GithubView) : null)) })
  await flushPromises()
  async function resume(ms: number) {
    show.value = false
    await view.vm.$nextTick()
    vi.setSystemTime(Date.now() + ms)
    show.value = true
    await flushPromises()
  }
  await resume(1000)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  reply({}, 503)
  await resume(60000)
  expect(view.text()).toContain('更新失败，仍显示上次榜单')
  fetchMock.mockRejectedValueOnce(Error())
  await resume(61000)
  expect(view.text()).toContain('仍显示上次榜单')
  reply({ message: '无权限' }, 403)
  await resume(61000)
  expect(view.text()).toContain('无权限')
})
test('榜单未指定模板时，先用纸张样式，结果返回后采用结果模板', async () => {
  const { reply } = mockHttp()
  const board = { ...config.tools.githubBoards[0], template: undefined! }
  useSiteStore().config = { ...config, tools: { ...config.tools, githubBoards: [board] } }
  reply({ items: [], template: 'forest', fetchedAt: '2026-12-15' })
  const view = mount(GithubView)
  const controls = view.getComponent(RankingControls)
  expect(controls.props('defaultTheme')).toBe('paper')
  await flushPromises()
  expect(controls.props('defaultTheme')).toBe('forest')
})

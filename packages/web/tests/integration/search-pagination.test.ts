// @vitest-environment jsdom
import { mount, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { KeepAlive, h, ref } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { afterEach, expect, test, vi } from 'vitest'
import { useSiteStore } from '@/stores/site'
import { config } from '../fixtures/portal'
import SearchView from '@/views/portal/search/SearchView.vue'
import SearchFilters from '@/views/portal/search/components/SearchFilters.vue'
import { mockHttp, pendingResponse } from '../mocks/http'

enableAutoUnmount(afterEach)
afterEach(() => localStorage.clear())

test('过期返回不清空列表，后台失败可重试，确认更新后才切换首页和游标', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  const clock = vi.spyOn(Date, 'now')
  const { fetchMock, reply, request } = mockHttp()
  const show = ref(true)
  const old = { id: '1', title: 'Python 入门', type: 'drive' }
  const fresh = { ...old, id: '2', title: 'Python 进阶' }
  reply({ items: [old], nextCursor: 'old' })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/search', name: 'search', component: SearchView }],
  })
  await router.push('/search?keyword=python')
  const view = mount(
    { render: () => h(KeepAlive, () => (show.value ? h(SearchView) : null)) },
    { attachTo: document.body, global: { plugins: [createPinia(), router] } },
  )
  async function toggle(visible: boolean) {
    show.value = visible
    await flushPromises()
  }
  await flushPromises()
  expect(view.get('mark').text()).toBe('Python')
  const title = view.get<HTMLButtonElement>('.result-title').element
  title.focus()
  expect(document.activeElement).toBe(title)
  title.blur()
  expect(document.activeElement).toBe(document.body)
  await toggle(false)
  clock.mockReturnValue(Date.now() + 301000)
  const pending = pendingResponse()
  fetchMock.mockReturnValueOnce(pending.promise)
  await toggle(true)
  expect(view.find('.search-renew').exists()).toBe(false)
  expect(view.get('#resultArea').attributes('inert')).toBeUndefined()
  expect(view.get('.end button').attributes('disabled')).toBeDefined()
  await toggle(false)
  expect(request(1).signal?.aborted).toBe(true)
  reply({ message: '网络不可用' }, 503)
  await toggle(true)
  pending.reply({ items: [] })
  await flushPromises()
  expect(view.get('.search-renew button').text()).toBe('重试')
  expect(view.find('.end button').exists()).toBe(false)
  reply({ items: [fresh], nextCursor: 'fresh' })
  await view.get('.search-renew button').trigger('click')
  await flushPromises()
  expect(view.get('.search-renew button').text()).toBe('查看最新')
  expect(view.get('.result h3').text()).toBe(old.title)
  await toggle(false)
  await toggle(true)
  expect(fetchMock).toHaveBeenCalledTimes(4)
  await view.get('.search-renew button').trigger('click')
  expect(view.get('.result h3').text()).toBe(fresh.title)
  expect(view.find('.search-renew').exists()).toBe(false)
  reply({ code: 'CURSOR_INVALID', message: '过期' }, 400)
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(4).path).toContain('cursor=fresh')
  reply({ message: '重试失败' }, 503)
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(5).path).not.toContain('cursor=')
  expect(view.get('.result h3').text()).toBe(fresh.title)
  expect(view.get('.search-renew').text()).toContain('已保留原结果')
  reply({ items: [fresh], nextCursor: 'new-ticket' })
  await view.get('.search-renew button').trigger('click')
  await flushPromises()
  expect(view.find('.search-renew').exists()).toBe(false)
  expect(view.get('.end').text()).toBe('加载更多')
  reply({ items: [old], nextCursor: 'page3' })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(7).path).toContain('cursor=new-ticket')
  reply({ code: 'CURSOR_INVALID', message: '过期' }, 400)
  await view.get('.end button').trigger('click')
  await flushPromises()
  reply({ items: [fresh], nextCursor: 'second' })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(view.find('.search-renew').exists()).toBe(false)
  expect(view.get('.end button').text()).toContain('从第一页')
  expect(view.findAll('.result')).toHaveLength(2)
  await view.get('.end button').trigger('click')
  expect(view.findAll('.result')).toHaveLength(1)
  clock.mockRestore()
})

test('部分来源超时且暂无结果时，显示空状态和清空筛选，不提示重搜', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ items: [], partial: true }))
    .mockResolvedValueOnce(Response.json({ items: [], partial: false }))
  vi.stubGlobal('fetch', fetchMock)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/search', name: 'search', component: SearchView }],
  })
  await router.push('/search?keyword=test&range=week')
  const view = mount(
    { render: () => h(KeepAlive, () => h(SearchView)) },
    { global: { plugins: [createPinia(), router] } },
  )
  await flushPromises()
  expect(view.get('.end').text()).toContain('暂未找到相关资料')
  expect(view.get('.end').text()).toContain('部分来源暂未返回')
  expect(view.find('.search-update').exists()).toBe(false)
  expect(view.get('.end button').text()).toBe('清空筛选')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await view.get('form.query').trigger('submit')
  await flushPromises()
  expect(view.find('.search-update').exists()).toBe(false)
  expect(view.get('.end').text()).toContain('没有找到相关资料')
  expect(view.find('.end .empty-state p').exists()).toBe(false)
  expect(view.get('.end button').text()).toBe('清空筛选')
  expect(fetchMock.mock.calls[1][0]).toBe(fetchMock.mock.calls[0][0])
})

test('续页失败保留原结果，重试使用相同的游标和路由筛选', async () => {
  // 手动触发续页。自动滚动由 Playwright 在真实浏览器中验证。
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ items: [{ id: '1', title: '上册' }], nextCursor: 'page+2' }))
    .mockResolvedValueOnce(Response.json({ code: 'BUSY', message: '稍后再试' }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ items: [{ id: '2', title: '下册' }] }))
  vi.stubGlobal('fetch', fetchMock)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/search', name: 'search', component: SearchView }],
  })
  await router.push({ name: 'search', query: { keyword: '构图', type: ['a', 'b'] } })
  const view = mount(
    { render: () => h(KeepAlive, () => h(SearchView)) },
    { global: { plugins: [createPinia(), router] } },
  )
  await flushPromises()
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(view.get('.end').text()).toContain('稍后再试')
  expect(view.get('.result h3').text()).toBe('上册')
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(view.findAll('.result h3').map((el) => el.text())).toEqual(['上册', '下册'])
  expect(view.get('.end').text()).toContain('没有更多了')
  const paths = fetchMock.mock.calls.map(([url]) => String(url))
  expect(paths).toHaveLength(3)
  expect(paths[1]).toBe(paths[2])
  const params = new URL(paths[2], 'https://example.test').searchParams
  expect(params.get('cursor')).toBe('page+2')
  expect(params.getAll('type')).toEqual(['a'])
  fetchMock.mockImplementation(async () => Response.json({ items: [] }))
  await router.push('/search?keyword=test&range=week')
  await flushPromises()
  expect(view.get('.end button').text()).toBe('清空筛选')
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.range).toBe('all')
  expect(view.find('.end button').exists()).toBe(false)
})

test('先提示后切换，过期时原列表仍能翻页，确认成功后从新首页开始', async () => {
  const scrollTo = vi.fn()
  vi.stubGlobal('scrollTo', scrollTo)
  vi.stubGlobal('IntersectionObserver', undefined)
  const partial = {
    items: [{ id: '1', title: '上册', type: 'drive' }],
    partial: true,
    nextCursor: 'old',
    supplement: 'ticket',
  }
  const updated = { items: [], added: 1, updateCursor: 'new' }
  const fetchMock = vi.fn<typeof fetch>()
  for (const body of [
    partial,
    updated,
    null,
    { items: [{ id: '2', title: '下册', type: 'drive' }] },
    partial,
    updated,
    { items: [{ id: '3', title: '新版', type: 'drive' }] },
  ]) {
    fetchMock.mockResolvedValueOnce(Response.json(body, { status: body ? 200 : 400 }))
  }
  vi.stubGlobal('fetch', fetchMock)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/search', name: 'search', component: SearchView }],
  })
  const path = '/search?keyword=test&range=all&sort=latest'
  await router.push(path)
  const view = mount(
    { render: () => h(KeepAlive, () => h(SearchView)) },
    { global: { plugins: [createPinia(), router] } },
  )
  await flushPromises()
  expect(view.get('.search-update').text()).toContain('找到 1 条')
  expect(view.get('.result h3').text()).toBe('上册')
  async function click(selector: string) {
    await view.get(selector + ' button').trigger('click')
    await flushPromises()
  }
  await click('.search-update')
  expect(view.text()).toContain('保留原结果')
  await click('.end')
  expect(view.findAll('.result')).toHaveLength(2)
  expect(String(fetchMock.mock.calls[3][0])).toContain('cursor=old')
  expect(view.find('.search-update button').exists()).toBe(false)
  await view.get('form.query').trigger('submit')
  await flushPromises()
  await click('.search-update')
  expect(view.get('.result h3').text()).toBe('新版')
  expect(scrollTo).toHaveBeenCalledWith(0, 0)
  expect(view.find('.search-update').exists()).toBe(false)
  expect(router.currentRoute.value.fullPath).toBe(path)
})

test('离开缓存页面后，首搜迟到也不启动补搜', async () => {
  const show = ref(true)
  let reply!: (value: Response) => void
  const fetchMock = vi.fn<typeof fetch>().mockReturnValue(
    new Promise((resolve) => {
      reply = resolve
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/search', name: 'search', component: SearchView }],
  })
  await router.push('/search?keyword=test')
  mount(
    { render: () => h(KeepAlive, () => (show.value ? h(SearchView) : null)) },
    { global: { plugins: [createPinia(), router] } },
  )
  show.value = false
  await flushPromises()
  reply(Response.json({ items: [], partial: true, supplement: 'ticket' }))
  await flushPromises()
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('原样确认网盘不重复查询，空关键词暂存筛选并允许撤销', async () => {
  const fetchMock = vi.fn(async () => Response.json({ items: [] }))
  vi.stubGlobal('fetch', fetchMock)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/search', name: 'search', component: SearchView }],
  })
  await router.push('/search?keyword=test&type=a')
  const view = mount(
    { render: () => h(KeepAlive, () => h(SearchView)) },
    { attachTo: document.body, global: { plugins: [createPinia(), router] } },
  )
  await flushPromises()
  const filters = view.getComponent(SearchFilters)
  filters.vm.$emit('change', { type: ['a'] })
  await flushPromises()
  await view.get('form.query input').setValue('')
  filters.vm.$emit('change', { type: ['b'] })
  await flushPromises()
  expect(view.get('.pending-filters').text()).toContain('test')
  expect(document.activeElement).toBe(view.get('form.query input').element)
  await view.get('.pending-filters button').trigger('click')
  expect(view.find('.pending-filters').exists()).toBe(false)
  filters.vm.$emit('change', { type: ['b'], range: 'week' })
  filters.vm.$emit('change', { type: ['a'] })
  await flushPromises()
  expect(view.find('.pending-filters').exists()).toBe(true)
  filters.vm.$emit('change', { range: 'all' })
  await flushPromises()
  expect(view.find('.pending-filters').exists()).toBe(false)
  expect(fetchMock).toHaveBeenCalledOnce()
  await view.get('form.query input').setValue('test')
  filters.vm.$emit('change', { type: ['b'] })
  await flushPromises()
  expect(router.currentRoute.value.query.type).toEqual(['b'])
})

test('直接访问或已有筛选历史时，搜索页箭头均直达首页', async () => {
  const fetchMock = vi.fn(async () => Response.json({ items: [] }))
  vi.stubGlobal('fetch', fetchMock)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: { template: '<div />' } },
      { path: '/search', name: 'search', component: SearchView },
    ],
  })
  const back = vi.spyOn(router, 'back')
  const push = vi.spyOn(router, 'push')
  history.replaceState(null, '')
  await router.push('/search?keyword=test')
  const view = mount(
    { render: () => h(KeepAlive, () => h(SearchView)) },
    { global: { plugins: [createPinia(), router] } },
  )
  await flushPromises()
  expect(view.get('.find .plain').attributes('aria-label')).toBe('返回首页')
  await view.get('.find .plain').trigger('click')
  expect(push).toHaveBeenCalledWith('/')
  expect(back).not.toHaveBeenCalled()

  history.replaceState({ back: '/search?keyword=test' }, '')
  await router.push('/search?keyword=again')
  await flushPromises()
  expect(view.get('.find .plain').attributes('aria-label')).toBe('返回首页')
  push.mockClear()
  await view.get('.find .plain').trigger('click')
  expect(back).not.toHaveBeenCalled()
  expect(push).toHaveBeenCalledWith('/')
  history.replaceState({ back: '/' }, '')
  await router.push('/search?keyword=fromHome')
  await flushPromises()
  await view.get('.find .plain').trigger('click')
  expect(back).toHaveBeenCalledOnce()
  history.replaceState(null, '')
})

test('全部网盘按配置分组，可进入单一网盘', async () => {
  const pinia = createPinia()
  useSiteStore(pinia).config = config
  const http = mockHttp()
  const items = [
    { id: '1', type: 'other', title: '其他' },
    { id: '2', type: 'a', title: '甲一' },
    { id: '3', type: 'a', title: '甲二' },
    { id: '4', type: 'a', title: '甲三' },
  ]
  const page = { snapshot: 'round', items, typeCounts: { a: 4, other: 1 }, total: 5 }
  http.reply({ ...page, grouped: true })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/search', name: 'search', component: SearchView }],
  })
  await router.push('/search?keyword=test')
  const view = mount(
    { render: () => h(KeepAlive, () => h(SearchView)) },
    { global: { plugins: [pinia, router] } },
  )
  await flushPromises()
  expect(http.request(0).path).toContain('group=drive')
  expect(view.findAll('.drive-heading h2').map((h) => h.text())).toEqual(['甲盘', 'other'])
  expect(view.findAll('.drive-heading button')).toHaveLength(1)
  expect(view.text()).not.toContain('查看完整列表')
  http.reply({ ...page, total: 4, items: items.slice(1) })
  await view.get('.drive-heading button').trigger('click')
  await flushPromises()
  expect(http.request(1).path).toContain('type=a&snapshot=round')
  expect(view.findAll('.drive-heading')).toHaveLength(0)
})

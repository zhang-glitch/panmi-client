// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { KeepAlive, h, ref } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { expect, test, vi } from 'vitest'
import { useSiteStore } from '@/stores/site'
import { config } from '../fixtures/portal'
import SearchView from '@/views/portal/search/SearchView.vue'
import SearchFilters from '@/views/portal/search/components/SearchFilters.vue'
import { mockHttp, pendingResponse } from '../mocks/http'

import { setupWeb } from '../setup'

setupWeb()

test('过期返回不清空列表，后台失败可重试，确认更新后才切换首页和游标', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  const clock = vi.spyOn(Date, 'now')
  const { fetchMock, reply, request } = mockHttp()
  const show = ref(true)
  const old = { id: '1', title: 'Python 入门', type: 'drive' }
  const fresh = { ...old, id: '2', title: 'Python 进阶' }
  reply({ items: [old], remainingMs: 300000, nextCursor: 'old' })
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
  const title = view.get<HTMLAnchorElement>('.result-title').element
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
  reply({ items: [fresh], remainingMs: 300000, nextCursor: 'fresh' })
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
  reply({ items: [fresh], remainingMs: 300000, nextCursor: 'new-ticket' })
  await view.get('.search-renew button').trigger('click')
  await flushPromises()
  expect(view.find('.search-renew').exists()).toBe(false)
  expect(view.get('.end').text()).toBe('加载更多')
  reply({ items: [old], remainingMs: 300000, nextCursor: 'page3' })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(7).path).toContain('cursor=new-ticket')
  reply({ code: 'CURSOR_INVALID', message: '过期' }, 400)
  await view.get('.end button').trigger('click')
  await flushPromises()
  reply({ items: [fresh], remainingMs: 300000, nextCursor: 'second' })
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
  let enter!: () => void
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private callback: (entries: { isIntersecting: boolean }[]) => void) {}
      observe(el: Element) {
        if (el.matches('.page-trigger')) enter = () => this.callback([{ isIntersecting: true }])
      }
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
  await router.push({ name: 'search', query: { keyword: '构图', type: 'a' } })
  const view = mount(
    { render: () => h(KeepAlive, () => h(SearchView)) },
    { global: { plugins: [createPinia(), router] } },
  )
  await flushPromises()
  expect(view.find('.end button').exists()).toBe(false)
  enter()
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

test('同轮补齐静默更新，新分类追加且无需用户确认', async () => {
  vi.useFakeTimers()
  const first = { id: '1', title: '上册', type: 'baidu' }
  const second = { id: '2', title: '下册', type: 'quark' }
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({
        items: [first],
        running: true,
        snapshot: 'id',
        grouped: true,
        typeCounts: { baidu: 1 },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        items: [second, first],
        running: false,
        grouped: true,
        typeCounts: { baidu: 5, quark: 1 },
        total: 6,
      }),
    )
  vi.stubGlobal('fetch', fetchMock)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/search', name: 'search', component: SearchView }],
  })
  await router.push('/search?keyword=test')
  const pinia = createPinia()
  useSiteStore(pinia).config = {
    ...config,
    panTypes: [
      { code: 'quark', label: '夸克', enabled: true },
      { code: 'baidu', label: '百度', enabled: true },
    ],
  }
  const view = mount(
    { render: () => h(KeepAlive, () => h(SearchView)) },
    { global: { plugins: [pinia, router] } },
  )
  await flushPromises()
  await vi.advanceTimersByTimeAsync(2500)
  await flushPromises()
  expect(view.findAll('.drive-heading small').map((row) => row.text())).toEqual(['5', '1'])
  expect(view.find('.search-update').exists()).toBe(false)
  expect(view.get('.result h3').text()).toBe('上册')
})

test('离开缓存页面后，首搜迟到也不启动轮询', async () => {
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
  reply(Response.json({ items: [], partial: true, running: true, snapshot: 'key' }))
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
  expect(router.currentRoute.value.query.type).toBe('b')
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

test.each(['grouped', 'single', 'empty'])('进度中断后保留重试和有效的续页操作 %s', async (mode) => {
  const grouped = mode === 'grouped'
  const empty = mode === 'empty'
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', undefined)
  const pinia = createPinia()
  useSiteStore(pinia).config = config
  const { reply, fetchMock, request } = mockHttp()
  const row = { id: '1', type: 'a', title: '甲一' }
  const p = {
    grouped,
    snapshot: 's',
    running: true,
    partial: true,
    items: [row],
    typeCounts: { a: 2 },
    total: 2,
    remainingMs: 298000,
  }
  const first = empty ? { ...p, items: [], total: 0, typeCounts: { b: 1 } } : p
  reply({ ...first, nextCursor: grouped ? undefined : 'c' })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/search', name: 'search', component: SearchView }],
  })
  await router.push('/search?keyword=test' + (grouped ? '' : '&type=a'))
  const view = mount(
    { render: () => h(KeepAlive, () => h(SearchView)) },
    { global: { plugins: [pinia, router] } },
  )
  try {
    await flushPromises()
    if (empty) {
      reply({ ...first, nextCursor: 'late' })
      await view.get('.end button').trigger('click')
      await flushPromises()
      expect(view.find('.end .brand-loading').exists()).toBe(true)
      expect(view.find('.end button').exists()).toBe(false)
    }
    fetchMock.mockRejectedValue(new Error('offline'))
    await vi.advanceTimersByTimeAsync(38000)
    expect(view.get('.end .retry-note').text()).toContain('中断')
    expect(view.find('.end button:not(.page-retry)').exists()).toBe(!grouped)
    const index = fetchMock.mock.calls.length
    reply({
      ...p,
      items: grouped ? [row] : [{ ...row, id: '2', title: '甲二' }],
      running: false,
      partial: false,
      typeCounts: { a: 3 },
      total: 3,
    })
    await view.get(grouped ? '.end .page-retry' : '.end button:not(.page-retry)').trigger('click')
    await flushPromises()
    expect(request(index).path).toContain(
      grouped ? 'snapshot=s&poll=1' : empty ? 'cursor=late' : 'cursor=c',
    )
    expect(view.find('.retry-note').exists()).toBe(false)
    if (!empty) expect(view.text()).toContain('甲一')
    if (grouped) expect(view.get('.drive-heading small').text()).toBe('3')
    else expect(view.text()).toContain('甲二')
  } finally {
    view.unmount()
    vi.useRealTimers()
  }
})

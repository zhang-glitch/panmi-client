// @vitest-environment jsdom
import { mount, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { KeepAlive, h, ref } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { afterEach, expect, test, vi } from 'vitest'
import SearchView from '@/views/portal/search/SearchView.vue'
import SearchFilters from '@/views/portal/search/components/SearchFilters.vue'

enableAutoUnmount(afterEach)
afterEach(() => localStorage.clear())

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
  expect(view.find('.search-update').exists()).toBe(false)
  expect(view.get('.end button').text()).toBe('清空筛选')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await view.get('form.query').trigger('submit')
  await flushPromises()
  expect(view.find('.search-update').exists()).toBe(false)
  expect(view.get('.end').text()).toContain('没有找到相关资料')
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
  expect(params.getAll('type')).toEqual(['a', 'b'])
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
  expect(fetchMock).toHaveBeenCalledOnce()
  await view.get('form.query input').setValue('test')
  filters.vm.$emit('change', { type: ['b'] })
  await flushPromises()
  expect(router.currentRoute.value.query.type).toEqual(['b'])
})

// @vitest-environment jsdom
import { mount, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { KeepAlive, h } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { afterEach, expect, test, vi } from 'vitest'
import SearchView from '@/views/portal/search/SearchView.vue'

enableAutoUnmount(afterEach)
afterEach(() => localStorage.clear())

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

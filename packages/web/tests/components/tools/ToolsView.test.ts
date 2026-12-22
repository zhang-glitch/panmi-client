// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import { config, user } from '../../fixtures/portal'
import { routerKey } from 'vue-router'
import ToolsView from '@/views/portal/tools/ToolsView.vue'
import { setupWeb } from '../../setup'
import { mockHttp, pendingResponse } from '../../mocks/http'

setupWeb()
test('输入防抖、空结果与部分结果，翻页失败保留工具并允许重试', async () => {
  vi.useFakeTimers()
  const { reply, request } = mockHttp()
  reply({ items: [] })
  const view = mount(ToolsView)
  await vi.advanceTimersByTimeAsync(200)
  expect(view.get('.end').text()).toBe('还没有工具，欢迎提交第一个')
  reply({
    items: [{ id: 'a', tags: [], name: '图片', url: 'https://example.test' }],
    nextCursor: 'next',
    partial: true,
  })
  await view.get('input').setValue('  pic  ')
  await vi.advanceTimersByTimeAsync(200)
  expect(request(1).path).toBe('/api/tools?keyword=pic')
  expect(view.text()).toContain('仅显示部分结果')
  reply({ message: '暂时失败' }, 503)
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(view.get('.end').text()).toContain('暂时失败')
  expect(view.get('.content-card').text()).toContain('图片')
  reply({ items: [] })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(2).path).toBe(request(3).path)
  expect(view.find('.end button').exists()).toBe(false)
})
test('多条件编码，图标失败回退，收藏失败不改状态，空结果一键清空', async () => {
  vi.useFakeTimers()
  useSiteStore().config = config
  useSessionStore().user = user
  const { reply, request, fetchMock } = mockHttp()
  const tool = { name: 'demo', id: 'a/b', tags: ['图像'], iconUrl: '/icon.png', isFavorite: false }
  reply({ items: [tool] })
  const view = mount(ToolsView, { global: { provide: { [routerKey as symbol]: {} } } })
  await view.get('input').setValue('C++')
  await view.get('.chip:last-child').trigger('click')
  await view.findAll('.tags button')[1].trigger('click')
  await vi.advanceTimersByTimeAsync(200)
  expect(decodeURIComponent(String(request(0).path))).toBe(
    '/api/tools?keyword=C++&category=pic&tag=开源',
  )
  await view.get('img').trigger('error')
  expect(view.get('b').text()).toBe('D')
  const heart = view.get('.plain')
  for (const status of [503, 200, 200]) {
    reply({ message: '未成功' }, status)
    await heart.trigger('click')
    await flushPromises()
    if (status === 503) expect(view.text()).toContain('未成功')
  }
  expect(request(2)).toMatchObject({ method: 'PUT', path: '/api/tools/a%2Fb/favorite' })
  expect(request(3).method).toBe('DELETE')
  expect(heart.attributes('aria-pressed')).toBe('false')
  const delayed = pendingResponse()
  fetchMock.mockReturnValueOnce(delayed.promise)
  await view.findAll('.tags button')[1].trigger('click')
  expect(view.get('.content-card').text()).toContain('demo')
  expect(view.find('.brand-loading').exists()).toBe(false)
  await vi.advanceTimersByTimeAsync(251)
  expect(view.findAll('.brand-loading')).toHaveLength(1)
  expect(view.get('.grid').classes()).toContain('updating')
  await vi.advanceTimersByTimeAsync(1)
  expect(request(4).path).toContain('category=pic')
  delayed.reply({ items: [] })
  await vi.advanceTimersByTimeAsync(1)
  expect(view.find('.brand-loading').exists()).toBe(false)
  expect(view.get('.catalog-empty').text()).toContain('C++')
  reply({ items: [] })
  await view.get('.end button').trigger('click')
  await vi.advanceTimersByTimeAsync(200)
  expect(request(5).path).toBe('/api/tools?')
})

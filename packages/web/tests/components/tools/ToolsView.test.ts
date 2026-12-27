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
test('工具库简介跟随公开配置更新，清空后不保留占位', async () => {
  const site = useSiteStore()
  site.config = { ...config, tools: { ...config.tools, libraryIntro: '发现实用工具' } }
  mockHttp().reply({ items: [] })
  const view = mount(ToolsView)
  expect(view.get('.library-intro').text()).toBe('发现实用工具')
  site.config = { ...config, tools: { ...config.tools, libraryIntro: '' } }
  await flushPromises()
  expect(view.find('.library-intro').exists()).toBe(false)
})
test('输入防抖、空结果与部分结果，翻页失败保留工具并允许重试', async () => {
  vi.useFakeTimers()
  const { reply, request, fetchMock } = mockHttp()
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
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  await view.get('.end button').trigger('click')
  await vi.advanceTimersByTimeAsync(251)
  expect(view.find('.end .brand-loading').exists()).toBe(true)
  expect(view.get('.grid').classes()).not.toContain('updating')
  slow.reply({ message: '暂时失败' }, 503)
  await flushPromises()
  expect(view.get('.end').text()).toContain('暂时失败')
  expect(view.get('.content-card').text()).toContain('图片')
  reply({ items: [] })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(2).path).toBe(request(3).path)
  expect(view.find('.end button').exists()).toBe(false)
})
test('更换筛选失败保留上次结果，重试沿用当前分类，空提示与筛选一致', async () => {
  vi.useFakeTimers()
  useSiteStore().config = config
  const { reply, request } = mockHttp()
  reply({ items: [{ id: '1', name: '原工具', tags: [] }], nextCursor: 'old' })
  const view = mount(ToolsView)
  await vi.advanceTimersByTimeAsync(1)
  reply({ message: '暂时失败' }, 503)
  await view.get('.chip:last-child').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(view.get('[role="alert"]').text()).toContain('更新失败，仍显示上次结果')
  expect(view.get('.content-card').text()).toContain('原工具')
  reply({ items: [] })
  await view.get('[role="alert"] button').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(request(2).path).toBe('/api/tools?category=pic')
  expect(view.get('.catalog-empty').text()).toContain('「图像」暂时没有工具')
  reply({ items: [] })
  await view.findAll('.tags button')[1].trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(view.get('.catalog-empty').text()).toContain('没有符合条件的工具')
  reply({ items: [] })
  await view.get('.chip:first-child').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(view.get('.catalog-empty').text()).toContain('暂无带有「开源」标签的工具')
  reply({ items: [] })
  await view.get('.end button').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  reply({ items: [] })
  await view.get('input').setValue('压缩')
  await vi.advanceTimersByTimeAsync(201)
  expect(view.get('.catalog-empty').text()).toContain('换个更简短的关键词试试')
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
  expect(request(5).path).toBe('/api/tools?preview=6')
})

test('多选标签按重复参数发送，逐项取消后恢复分类预览', async () => {
  vi.useFakeTimers()
  useSiteStore().config = config
  const { reply, request } = mockHttp()
  const view = mount(ToolsView)
  const tags = view.findAll('.tags button')
  reply({ items: [] })
  await tags[0].trigger('click')
  await tags[1].trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(decodeURIComponent(String(request(0).path))).toBe('/api/tools?tag=图像&tag=开源')
  expect(view.get('.tool-count').text()).toContain('任一')
  expect(view.findAll('.tags [aria-pressed=true]')).toHaveLength(2)
  reply({ items: [] })
  await tags[0].trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(decodeURIComponent(String(request(1).path))).toBe('/api/tools?tag=开源')
  reply({ items: [] })
  await tags[1].trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(request(2).path).toBe('/api/tools?preview=6')
})

test('再次点击标签取消选择时保留关键词与分类', async () => {
  vi.useFakeTimers()
  useSiteStore().config = config
  const { reply, request } = mockHttp()
  const view = mount(ToolsView)
  reply({ items: [] })
  await view.get('input').setValue('test')
  await view.get('.chip:last-child').trigger('click')
  await view.get('.tags button').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  reply({ items: [] })
  expect(view.get('.filter-block').findAll('.link')).toHaveLength(1)
  expect(view.get('.result-bar .link').text()).toBe('清空筛选')
  await view.get('.tags button[aria-pressed=true]').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(request(1).path).toBe('/api/tools?keyword=test&category=pic')
  expect(view.find('.tags button[aria-pressed=true]').exists()).toBe(false)
})

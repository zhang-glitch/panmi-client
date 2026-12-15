// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import ToolsView from '@/views/tools/ToolsView.vue'
import { setupWeb } from '../../setup'
import { mockHttp } from '../../mocks/http'

setupWeb()
test('输入防抖、空结果与部分结果，翻页失败保留工具并允许重试', async () => {
  vi.useFakeTimers()
  const { reply, request } = mockHttp()
  reply({ items: [] })
  const view = mount(ToolsView)
  await vi.advanceTimersByTimeAsync(200)
  expect(view.get('.end').text()).toBe('暂无结果')
  reply({ items: [{ name: '图片', url: 'https://example.test' }], nextCursor: 'next', partial: true })
  await view.get('input').setValue('  pic  ')
  await vi.advanceTimersByTimeAsync(200)
  expect(request(1).path).toBe('/api/tools?keyword=pic')
  expect(view.text()).toContain('仅显示部分结果')
  reply({ message: '暂时失败' }, 503)
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(view.get('.end').text()).toContain('暂时失败')
  expect(view.get('.tool').text()).toContain('图片')
  reply({ items: [] })
  await view.get('.end button').trigger('click')
  await flushPromises()
  expect(request(2).path).toBe(request(3).path)
  expect(view.find('.end button').exists()).toBe(false)
})

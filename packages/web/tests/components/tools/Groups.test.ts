// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { test, expect, vi } from 'vitest'
import { useSiteStore } from '@/stores/site'
import ToolsView from '@/views/portal/tools/ToolsView.vue'
import CategoryNav from '@/views/portal/tools/components/CategoryNav.vue'
import { config } from '../../fixtures/portal'
import { tool } from '../../fixtures/tools'
import { mockHttp } from '../../mocks/http'
import { setupWeb, stubDialogs } from '../../setup'
import { nextTick } from 'vue'
setupWeb()

test('分组遵循后台顺序，保留空分类入口和历史工具，仅在预览跨断点时重查', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('innerWidth', 1440)
  const categories = [
    { code: 'ai', label: 'AI 助手' },
    { code: 'pic', label: '图像' },
    { code: 'unused', label: '空类' },
  ]
  useSiteStore().config = { ...config, tools: { ...config.tools, categories } }
  const http = mockHttp()
  const page = {
    total: 12,
    groups: [
      { category: 'pic', total: 8 },
      { category: 'ai', total: 3 },
      { category: 'legacy', total: 1 },
    ],
    items: ['pic', 'ai', 'ai', 'legacy'].map((category, i) => ({ ...tool, category, id: String(i) })),
  }
  http.reply(page)
  const view = mount(ToolsView)
  await vi.advanceTimersByTimeAsync(2)
  expect(http.request(0).path).toBe('/api/tools?preview=6')
  expect(view.findAll('.group-heading h2').map((el) => el.text())).toEqual(['AI 助手', '图像', 'legacy'])
  expect(view.findAll('.group-heading button')).toHaveLength(2)
  expect(view.find('.tool-card .category').exists()).toBe(false)
  expect(view.findAll('.category-list small').map((el) => el.text())).toEqual(['12', '3', '8', '0', '1'])
  async function resize(width: number) {
    vi.stubGlobal('innerWidth', width)
    window.dispatchEvent(new Event('resize'))
    await vi.advanceTimersByTimeAsync(2)
  }
  http.reply(page)
  await resize(375)
  expect(http.request(1).path).toBe('/api/tools?preview=3')
  await resize(320)
  http.reply({ items: [], total: 0 })
  await view.get('.group-heading button').trigger('click')
  await vi.advanceTimersByTimeAsync(2)
  expect(http.request(2).path).toBe('/api/tools?category=ai')
  expect(view.find('.group-heading').exists()).toBe(false)
  await resize(1440)
  expect(http.fetchMock).toHaveBeenCalledTimes(3)
})
test('导航自动滚到选中项，底部面板支持选中、遮罩、关闭和原生关闭事件', async () => {
  stubDialogs()
  vi.stubGlobal('innerWidth', 375)
  const view = mount(CategoryNav, {
    props: {
      items: [
        { code: 'cat', label: '分类' },
        { code: 'ai', label: '智能', count: 3 },
      ],
      selected: 'missing',
    },
  })
  const list = view.get('.category-list').element
  Object.defineProperties(list, {
    clientWidth: { value: 100 },
    scrollWidth: { value: 500 },
    clientHeight: { value: 100 },
  })
  Object.defineProperties(view.get('.category-list button').element, {
    offsetLeft: { value: 300 },
    offsetTop: { value: 300 },
    offsetWidth: { value: 40 },
    offsetHeight: { value: 40 },
  })
  await view.setProps({ selected: 'cat' })
  expect(list.scrollLeft).toBe(270)
  expect(list.scrollTop).toBe(270)
  for (const method of ['close', 'backdrop', 'button', 'choose']) {
    const toggle = view.get('.expand')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    const sheet = document.querySelector<HTMLDialogElement>('.category-sheet')!
    expect(sheet.open).toBe(true)
    expect(sheet.textContent).toContain('3 个')
    if (method === 'close') sheet.dispatchEvent(new Event('close'))
    if (method === 'backdrop') sheet.click()
    if (method === 'button') sheet.querySelector<HTMLButtonElement>('.plain')!.click()
    if (method === 'choose') sheet.querySelector<HTMLButtonElement>('[aria-label="智能"]')!.click()
    await nextTick()
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(sheet.open).toBe(false)
  }
  expect(view.emitted('choose')).toEqual([['ai']])
})

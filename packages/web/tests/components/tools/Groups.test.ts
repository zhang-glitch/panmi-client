// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { test, expect, vi } from 'vitest'
import { useSiteStore } from '@/stores/site'
import { useSessionStore } from '@/stores/session'
import ToolsView from '@/views/portal/tools/ToolsView.vue'
import CategoryNav from '@/views/portal/tools/components/CategoryNav.vue'
import { config } from '../../fixtures/portal'
import { tool } from '../../fixtures/tools'
import { mockHttp, pendingResponse } from '../../mocks/http'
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
  const view = mount(ToolsView, { global: { stubs: { RouterLink: true } } })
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
  // 分类详情只返回局部 total，跨页面发布后仍需校正导航的全站计数。
  const session = useSessionStore()
  http.reply({ ...page, groups: [{ category: 'ai', total: 4 }] })
  http.reply({ items: page.items.slice(1, 3), total: 4 })
  session.catalogRevision++
  await vi.advanceTimersByTimeAsync(5)
  expect(http.request(3).path).toBe('/api/tools?preview=3')
  expect(http.request(4).path).toBe('/api/tools?category=ai')
  expect(view.findAll('.category-list small').map((el) => el.text())).toEqual(['4', '4', '0', '0'])
  http.reply({}, 503)
  http.reply({ items: [], total: 0 })
  session.catalogRevision++
  await vi.advanceTimersByTimeAsync(5)
  expect(view.find('.category-list small').exists()).toBe(false)
  expect(view.find('.catalog-empty').exists()).toBe(true)
  const stale = pendingResponse()
  http.fetchMock.mockReturnValueOnce(stale.promise)
  http.reply({ items: [], total: 0 })
  session.catalogRevision++
  await vi.advanceTimersByTimeAsync(5)
  http.reply(page)
  await view.get('.category-list button').trigger('click')
  await vi.advanceTimersByTimeAsync(5)
  stale.reply({ groups: [], items: [] })
  await vi.advanceTimersByTimeAsync(5)
  expect(view.get('.category-list small').text()).toBe('12')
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

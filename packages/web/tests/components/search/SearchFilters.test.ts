// @vitest-environment jsdom
import { choose } from '../../fields'
import { mount } from '@vue/test-utils'
import { test, expect, vi } from 'vitest'
import { h, nextTick } from 'vue'
import BackToTop from '@/components/BackToTop.vue'
import SearchFilters from '@/views/portal/search/components/SearchFilters.vue'
import { parseSearchQuery, titlePattern } from '@/views/portal/search/query'
import { useSiteStore } from '@/stores/site'
import { config } from '../../fixtures/portal'
import { setupWeb, stubDialogs } from '../../setup'
import SearchResultItem from '@/views/portal/search/components/SearchResultItem.vue'
import { resource } from '../../fixtures/portal'

setupWeb()
test('数量区分全部与单选，仅横移网盘栏，空网盘仍可取消', async () => {
  useSiteStore().config = config
  const query = parseSearchQuery({ keyword: '图' })
  const view = mount(SearchFilters, { props: { query, total: 9, typeCounts: { a: 9 }, partial: true } })
  expect(view.get('.result-count').text()).toContain('已找到 9 条')
  expect(view.get('.drive-shortcuts small').text()).toBe('9')
  const rail = view.get('.drive-shortcuts').element
  Object.defineProperty(rail, 'clientWidth', { value: 100 })
  const drive = view.get('[data-drive=a]').element
  Object.defineProperties(drive, { offsetLeft: { value: 200 }, offsetWidth: { value: 60 } })
  await view.setProps({ query: { ...query, type: ['a'] } })
  expect(rail.scrollLeft).toBe(187)
  // 当前网盘已完整可见，更新数量不能把用户横滑的位置拉回中央。
  rail.scrollLeft = 180
  await view.setProps({ typeCounts: { a: 8 } })
  expect(rail.scrollLeft).toBe(180)
  await view.setProps({ query: { ...query, type: ['a'] } })
  expect(rail.scrollLeft).toBe(180)
  const all = view.get('.drive-shortcuts button').element
  Object.defineProperty(all, 'offsetWidth', { value: 30 })
  rail.scrollLeft = 185
  await view.setProps({ typeCounts: { a: 9 } })
  // 用户横滑后即使当前选项被遮挡，进度变化也不能打断浏览。重新选盘才定位。
  expect(rail.scrollLeft).toBe(185)
  await view.setProps({ query: { ...query, type: ['a'] } })
  expect(rail.scrollLeft).toBe(170)
  await view.setProps({ query: { ...query, type: ['unknown'] }, filtering: true })
  expect(view.get('.result-count').text()).toContain('筛选中')
  await view.setProps({ query, filtering: false, partial: false })
  expect(view.get('.result-count').text()).toContain('共 9 条')
  await view.get('#diskBtn').trigger('click')
  expect(view.get('.disk-chip small').text()).toBe('9')
  rail.scrollLeft = 160
  await view.setProps({ typeCounts: { a: 1, b: 2 } })
  expect(rail.scrollLeft).toBe(160)
  expect(view.find('[aria-label=结果布局]').exists()).toBe(false)
  await view.findAll('.disk-chip')[1].trigger('click')
  expect(view.emitted('change')).toEqual([[{ type: ['a'] }]])
  await view.setProps({ typeCounts: {} })
  await view.get('#diskBtn').trigger('click')
  expect(view.get('.disk-chip small').text()).toBe('0')
  expect(view.get('[data-drive=a] small').text()).toBe('0')
})
test('横屏矮窗只有更新提示独立吸顶，恢复高度后回到工具栏', async () => {
  const short = Object.assign(new EventTarget(), { matches: true })
  vi.stubGlobal('matchMedia', (q: string) => (q.includes('max-height') ? short : undefined))
  const view = mount(SearchFilters, {
    props: { query: parseSearchQuery({ keyword: '图' }) },
    slots: { renew: () => h('div', { class: 'search-renew' }, '查看最新') },
  })
  expect(view.findAll('.search-renew')).toHaveLength(1)
  expect(view.find('.search-toolbar .search-renew').exists()).toBe(false)
  short.matches = false
  short.dispatchEvent(new Event('change'))
  await nextTick()
  expect(view.findAll('.search-renew')).toHaveLength(1)
  expect(view.get('.search-toolbar .search-renew').text()).toBe('查看最新')
})
test('打开后可直接选网盘，外部指针和键盘移出均收起菜单', async () => {
  useSiteStore().config = config
  const view = mount(SearchFilters, {
    attachTo: document.body,
    props: { query: parseSearchQuery({ keyword: '图' }) },
  })
  const trigger = view.get('#diskBtn')
  await trigger.trigger('click')
  expect(document.activeElement).toBe(view.get('.disk-chip').element)
  await trigger.trigger('pointerdown')
  await view.get('.disk-chip').trigger('pointerdown')
  await view.get('.disk-chip').trigger('keydown', { key: 'Escape' })
  expect(document.activeElement).toBe(trigger.element)
  await trigger.trigger('click')
  await view.get('.app-select').trigger('focusin')
  expect(view.find('#diskMenu').exists()).toBe(false)
  await trigger.trigger('click')
  await view.get('.app-select').trigger('pointerdown')
  expect(view.find('#diskMenu').exists()).toBe(false)
})

test('面板支持关闭与直接切换到全部，时间和排序只发送变更字段', async () => {
  useSiteStore().config = config
  const query = parseSearchQuery({ keyword: '图', type: 'a' })
  const view = mount(SearchFilters, { props: { query } })
  const menu = view.get('#diskBtn')
  await menu.trigger('click')
  expect(view.findAll('.disk-chip')[1].attributes('aria-pressed')).toBe('true')
  await view.get('#diskMenu header button').trigger('click')
  expect(view.emitted('change')).toBeUndefined()
  await menu.trigger('click')
  await view.get('.disk-chip').trigger('click')
  expect(view.find('#diskMenu').exists()).toBe(false)
  await view.get('.drive-shortcuts [data-drive=a]').trigger('click')
  await choose(view, 'week')
  await choose(view, 'relevance', 1)
  expect(view.emitted('change')).toEqual([
    [{ type: [] }],
    [{ type: ['a'] }],
    [{ range: 'week' }],
    [{ sort: 'relevance' }],
  ])
  await menu.trigger('click')
  await view.setProps({ query: { ...query, type: [] } })
  expect(view.find('#diskMenu').exists()).toBe(false)
  expect(query.type).toEqual(['a'])
})

test('滚动后切换屏宽，回顶在桌面和手机都独立悬浮，不进入筛选栏', async () => {
  const desktop = Object.assign(new EventTarget(), { matches: true })
  const wide = Object.assign(new EventTarget(), { matches: true })
  const scroll = vi.fn()
  vi.stubGlobal('scrollY', 600)
  vi.stubGlobal('scrollTo', scroll)
  vi.stubGlobal('matchMedia', (query: string) => (query.includes('721px') ? desktop : wide))
  useSiteStore().config = config
  const view = mount(SearchFilters, {
    props: { query: parseSearchQuery({ keyword: '合集', type: 'a' }) },
    slots: { actions: () => h(BackToTop) },
  })
  await nextTick()
  expect(view.find('.filters .back-top').exists()).toBe(false)
  expect(view.get('.back-top').attributes('style')).toContain('bottom: 20px')
  await view.get('.back-top').trigger('click')
  expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
  wide.matches = false
  wide.dispatchEvent(new Event('change'))
  desktop.matches = false
  desktop.dispatchEvent(new Event('change'))
  await nextTick()
  expect(view.findAll('.back-top')).toHaveLength(1)
  expect(view.find('.filters .back-top').exists()).toBe(false)
  expect(view.get('.back-top').attributes('style')).toContain('bottom: 20px')
  await view.get('.back-top').trigger('click', { detail: 1 })
  expect(scroll).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' })
  vi.stubGlobal('scrollY', 0)
  window.dispatchEvent(new Event('scroll'))
  await nextTick()
  expect(view.find('.back-top').exists()).toBe(false)
})

test('手机网盘弹窗取消不修改选中项，无可选网盘仍能清空旧条件', async () => {
  stubDialogs()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const view = mount(SearchFilters, {
    props: { query: parseSearchQuery({ type: 'a' }) },
    attachTo: document.body,
  })
  await view.get('#diskBtn').trigger('click')
  expect(view.get<HTMLDialogElement>('#diskMenu').element.open).toBe(true)
  expect(document.activeElement).toBe(view.get('.disk-chip').element)
  await view.get('#diskMenu').trigger('cancel')
  expect(view.emitted('change')).toBeUndefined()
  await view.get('.drive-shortcuts button').trigger('click')
  expect(view.emitted('change')).toEqual([[{ type: [] }]])
})
test('桌面快捷筛选只在有选择时清空，重置同步排序和时间', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  useSiteStore().config = config
  const query = parseSearchQuery({ keyword: '图', type: 'a', sort: 'relevance' })
  const view = mount(SearchFilters, { props: { query } })
  await view.get('.drive-shortcuts [data-drive=a]').trigger('click')
  await view.get('.drive-shortcuts button').trigger('click')
  await view.get('.reset-filters').trigger('click')
  await view.setProps({ query: { ...query, type: ['extra'] } })
  expect(view.get('#diskBtn').attributes('title')).toBe('extra')
  expect(view.get('#diskBtn').text()).toContain('extra')
  await view.setProps({ query: { ...query, type: [] } })
  await view.get('.drive-shortcuts button').trigger('click')
  expect(view.emitted('change')).toEqual([
    [{ type: ['a'] }],
    [{ type: [] }],
    [{ type: [], range: 'all', sort: 'latest' }],
  ])
})
test('重复命中逐处高亮，空关键词还原标题，已查看的资源保留统一入口', async () => {
  const item = { ...resource, title: '甲乙甲', sizeBytes: 0, publishedAt: '2026-05-01T00:00:00Z' }
  const view = mount(SearchResultItem, {
    props: {
      resource: item,
      highlight: titlePattern('甲'),
      drive: '网盘',
      viewed: true,
    },
  })
  expect(view.findAll('mark')).toHaveLength(2)
  expect(view.get('time').attributes('datetime')).toBe(item.publishedAt)
  expect(view.classes()).toContain('viewed')
  expect(view.get('.origin').text()).toBe(item.source)
  expect(view.get('svg.entry-arrow').attributes('aria-hidden')).toBe('true')
  await view.setProps({ highlight: titlePattern('') })
  expect(view.get('h3').text()).toBe(item.title)
  expect(view.find('mark').exists()).toBe(false)
  const title = 'C++ / c++ / C+ / CXX'
  await view.setProps({ resource: { ...item, title }, highlight: titlePattern('c++') })
  expect(view.findAll('mark').map((m) => m.text())).toEqual(['C++', 'c++'])
  expect(view.get('h3').element.textContent).toBe(title)
  expect('a.NET A-NET'.split(titlePattern('.net')!)).toEqual(['a', '.NET', ' A-NET'])
})

// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'
import { config, user } from '../../fixtures/portal'
import { routerKey } from 'vue-router'
import ToolsView from '@/views/portal/tools/ToolsView.vue'
import { setupWeb, stubDialogs } from '../../setup'
import { mockHttp, pendingResponse } from '../../mocks/http'

setupWeb()
test('续页和收藏不更新无关卡片，同一 ID 的新版本仍正常渲染', async () => {
  vi.useFakeTimers()
  useSessionStore().user = user
  const { reply } = mockHttp()
  const a = { id: 'a', name: '画板', url: 'https://example.test', tags: [], isFavorite: false }
  const b = { ...a, id: 'b', name: '笔记' }
  reply({ items: [a, b], nextCursor: 'b' })
  const updates: string[] = []
  const view = mount(ToolsView, {
    global: {
      mixins: [
        {
          updated() {
            if (this.$options.__name === 'ToolCard') updates.push(this.$props.tool.id)
          },
        },
      ],
    },
  })
  await vi.advanceTimersByTimeAsync(1)
  updates.length = 0
  reply({ items: [{ ...a, id: 'c' }] })
  await view.get('.end button').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(view.findAll('.tool-card')).toHaveLength(3)
  expect(updates).not.toContain('b')
  reply({})
  await view.get('.favorite').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(updates).toContain('a')
  expect(updates).not.toContain('b')
  reply({ items: [{ ...a, name: '新版画板' }] })
  await view.get('input[type="search"]').setValue('新版')
  await vi.advanceTimersByTimeAsync(210)
  expect(view.get('.tool-name').text()).toBe('新版画板')
})
test('收藏与取消立即同步卡片和详情，不显示加载图，失败时恢复已确认的状态', async () => {
  vi.useFakeTimers()
  useSessionStore().user = user
  const { reply, fetchMock, request } = mockHttp()
  reply({ items: [{ id: 'x', name: '画板', url: 'https://example.test', tags: [], isFavorite: false }] })
  const view = mount(ToolsView, { global: { stubs: { ElDialog: { template: '<div><slot/></div>' } } } })
  await vi.advanceTimersByTimeAsync(1)
  const heart = view.get('.favorite')
  await view.get('.more').trigger('click')
  const save = view.get('.save-tool')
  for (const [index, method] of ['PUT', 'DELETE'].entries()) {
    const slow = pendingResponse()
    fetchMock.mockReturnValueOnce(slow.promise)
    await (index ? heart : save).trigger('click')
    await vi.advanceTimersByTimeAsync(600)
    expect(request(index + 1).method).toBe(method)
    for (const button of [heart, save]) {
      expect(button.attributes('aria-pressed')).toBe(String(!index))
      expect(button.attributes('disabled')).toBeDefined()
      expect(button.find('.brand-loading').exists()).toBe(false)
      expect(button.find('svg').exists()).toBe(true)
    }
    slow.reply({ message: '未能取消收藏' }, index ? 503 : 200)
    await flushPromises()
    expect(heart.attributes('aria-pressed')).toBe('true')
    expect(save.text()).toBe('已收藏')
    expect(save.attributes('disabled')).toBeUndefined()
  }
  expect(view.get('[role="alert"]').text()).toContain('未能取消收藏')
  await vi.advanceTimersByTimeAsync(4000)
  expect(view.find('[role="alert"]').exists()).toBe(false)
})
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
  expect(view.get('.end').text()).toBe('暂无工具')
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
test('更换筛选失败清空上次结果，重试沿用当前分类，空提示与筛选一致', async () => {
  vi.useFakeTimers()
  useSiteStore().config = config
  const { reply, request } = mockHttp()
  reply({ items: [{ id: '1', name: '原工具', tags: [] }], nextCursor: 'old' })
  const view = mount(ToolsView)
  await vi.advanceTimersByTimeAsync(1)
  reply({ message: '暂时失败' }, 503)
  await view.get('.chip:last-child').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(view.get('[role="alert"]').text()).toBe('暂时失败')
  expect(view.find('.content-card, .catalog-empty, .tool-count').exists()).toBe(false)
  reply({ items: [] })
  await view.get('.catalog-results .page-retry').trigger('click')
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
  expect(view.find('.catalog-empty p').exists()).toBe(false)
  expect(view.get('.catalog-empty button').text()).toBe('查看全部工具')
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
  expect(view.find('.result-bar .link').exists()).toBe(false)
  expect(view.get('.catalog-empty button').text()).toBe('清空搜索和筛选')
  await view.get('.tags button[aria-pressed=true]').trigger('click')
  await vi.advanceTimersByTimeAsync(1)
  expect(request(1).path).toBe('/api/tools?keyword=test&category=pic')
  expect(view.find('.tags button[aria-pressed=true]').exists()).toBe(false)
})

test('手机筛选先编辑再应用，点遮罩或切换到桌面放弃未提交选项', async () => {
  stubDialogs()
  vi.useFakeTimers()
  const media = Object.assign(new EventTarget(), { matches: true })
  vi.stubGlobal('matchMedia', () => media)
  useSiteStore().config = config
  const { reply, fetchMock, request } = mockHttp()
  reply({ items: [], groups: [] })
  const view = mount(ToolsView)
  await vi.advanceTimersByTimeAsync(1)
  const open = () => view.get('.phone-filter').trigger('click')
  const apply = async () => {
    reply({ items: [] })
    await view.get('.filter-confirm .primary').trigger('click')
    await vi.advanceTimersByTimeAsync(1)
  }
  await open()
  const dialog = view.get('dialog.phone-sheet')
  await view.get('.sheet-body').trigger('pointerdown')
  await dialog.trigger('click')
  expect(view.find('dialog.phone-sheet').exists()).toBe(true)
  await dialog.trigger('pointerdown')
  await dialog.trigger('click')
  expect(view.find('dialog.phone-sheet').exists()).toBe(false)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await open()
  const tags = () => view.findAll('[aria-label="标签"] button')
  await tags()[0].trigger('click')
  await view.findAll('[aria-label="工具排序"] button')[1].trigger('click')
  await apply()
  expect(request(1).path).toContain('sort=updated')
  expect(view.get('.active-options').text()).toContain('#图像')
  await open()
  await tags()[0].trigger('click')
  await tags()[1].trigger('click')
  await apply()
  expect(view.get('.active-options').text()).toContain('#开源')
  await open()
  await view.get('.filter-confirm .quiet').trigger('click')
  await apply()
  expect(view.find('.active-options').exists()).toBe(false)
  await open()
  await tags()[0].trigger('click')
  await view.get('dialog.phone-sheet .plain').trigger('click')
  expect(view.find('.active-options').exists()).toBe(false)
  await open()
  await tags()[0].trigger('click')
  media.matches = false
  media.dispatchEvent(new Event('change'))
  await view.vm.$nextTick()
  expect(view.find('dialog.phone-sheet').exists()).toBe(false)
  expect(view.find('.tags').exists()).toBe(true)
})

test('手机管理员可直接管理和发布，单独切换排序不丢标签，已选项可逐个清除', async () => {
  stubDialogs()
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  useSiteStore().config = config
  useSessionStore().user = { ...user, role: 'admin' }
  const { reply, request } = mockHttp()
  reply({ items: [] })
  const view = mount(ToolsView)
  await vi.advanceTimersByTimeAsync(1)
  expect(view.get('.manage-link').text()).toBe('管理')
  expect(view.get('[aria-label="发布工具"]').text()).toContain('发布')
  const open = () => view.get('.phone-filter').trigger('click')
  const click = async (selector: string) => {
    reply({ items: [] })
    await view.get(selector).trigger('click')
    await vi.advanceTimersByTimeAsync(1)
  }
  await open()
  await view.get('[aria-label="标签"] button').trigger('click')
  await click('.filter-confirm .primary')
  await open()
  await view.findAll('[aria-label="工具排序"] button')[2].trigger('click')
  await click('.filter-confirm .primary')
  expect(view.findAll('.active-options button')).toHaveLength(2)
  await click('.active-options button')
  expect(request(3).path).toBe(request(1).path)
  await click('.active-options button')
  expect(request(4).path).toBe(request(0).path)
})

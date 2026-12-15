// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, test, vi } from 'vitest'
import { router } from '@/router'
import App from '@/App.vue'
import { useSessionStore } from '@/stores/session'
import { pendingResponse } from '../mocks/http'
import { config, resource, user } from '../fixtures/portal'
import { setupWeb, stubDialogs } from '../setup'

setupWeb()
// 等路由真正完成异步组件加载，再断言页面。避免并行构建时依赖固定渲染时长。
async function navigateByClick(click: () => Promise<unknown>) {
  const finished = new Promise<void>((resolve, reject) => {
    const stop = router.afterEach((_to, _from, failure) => {
      stop()
      if (failure) reject(failure)
      else resolve()
    })
  })
  await click()
  await finished
  await flushPromises()
}

async function openPortal() {
  stubDialogs()
  vi.stubGlobal('scrollTo', vi.fn())
  const fetchMock = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fetchMock)
  let offline = true
  fetchMock.mockImplementation(async (url) => {
    const path = new URL(String(url), 'https://example.test').pathname
    switch (path) {
      case '/api/config/public':
        return offline ? Response.json({}, { status: 503 }) : Response.json(config)
      case '/api/me':
        return Response.json(user)
      case '/api/messages/unread-count':
        return Response.json({ count: 1 })
      case '/api/messages':
        return Response.json({ items: [] })
      case '/api/search/hot-keywords':
        return Response.json({ items: ['绘画'] })
      case '/api/search':
        return Response.json({ items: [{ ...resource, isUnlocked: true }], partial: true })
      case '/api/resource/file':
        return Response.json({ ...resource, isUnlocked: true })
      case '/api/resource/file/detail':
        return Response.json({ url: 'https://example.test' })
      case '/api/resources/unlocked':
        return Response.json({ items: [] })
      case '/api/points/balance':
        return Response.json({ balance: 0, signedToday: true })
      case '/api/tools':
        return Response.json({ items: [{ name: '图像工具', url: 'https://example.test' }] })
      case '/api/github/rankings/top/results':
      case '/api/github/rankings/new/results':
        return Response.json({
          items: [{ owner: 'demo', name: 'repo', stars: 42, url: 'https://example.test' }],
        })
      default:
        throw Error('未知请求 ' + path)
    }
  })
  const pinia = createPinia()
  await router.push('/search?keyword=%20')
  expect(router.currentRoute.value.name).toBe('home')
  const view = mount(App, { global: { plugins: [pinia, router] } })
  await flushPromises()
  expect(view.text()).toContain('站点配置暂不可用')
  offline = false
  await view.get('.retry button').trigger('click')
  await flushPromises()
  return { pinia, view, fetchMock }
}

test('空关键词回首页，配置重试、主题、消息与会话联动', async () => {
  const { pinia, view } = await openPortal()
  expect(document.title).toContain('测试站点')
  expect(view.get('#firstTip').text()).toContain('初次访问')
  await view.get('#firstTip button').trigger('click')
  expect(localStorage.getItem('panmi-visited')).toBe('1')
  expect(view.get('.foot-links a').attributes('href')).toBe(config.site.feedbackTarget)
  await view.get('.foot-links button').trigger('click')
  expect(view.get('dialog').element.open).toBe(true)
  await view.get('.dialoghead button').trigger('click')
  expect(view.get('dialog').element.open).toBe(false)
  expect(view.find('#msgBtn i').exists()).toBe(true)
  await view.get('#msgBtn').trigger('click')
  await flushPromises()
  expect(view.get('#panel').text()).toContain('暂无消息')
  await view.get('#panel').trigger('keydown', { key: 'Escape' })
  await view.get('#msgBtn').trigger('click')
  await view.get('#msgBtn').trigger('click')
  expect(view.find('#panel').exists()).toBe(false)
  const theme = view.get('[aria-label^="主题切换"]')
  await theme.trigger('click')
  await view.get('.outside').trigger('click')
  expect(view.find('#panel').exists()).toBe(false)
  await theme.trigger('click')
  await view.findAll('#panel button')[1].trigger('click')
  expect(localStorage.getItem('panmi-theme')).toBe('dark')
  useSessionStore(pinia).user = undefined
  await flushPromises()
  expect(view.find('#msgBtn i').exists()).toBe(false)
})

test('热词进入搜索，切换排序后复看详情，返回保留列表', async () => {
  const { view, fetchMock } = await openPortal()
  await navigateByClick(() => view.get('.words button').trigger('click'))
  expect(view.find('.result').exists()).toBe(true)
  expect(router.currentRoute.value.query.keyword).toBe('绘画')
  expect(view.get('.result').text()).toContain('已解锁')
  await view.get('.retry button').trigger('click')
  await flushPromises()
  await view.get('form.query').trigger('submit')
  await flushPromises()
  await navigateByClick(() => view.get('select[aria-label=排序]').setValue('relevance'))
  expect(router.currentRoute.value.query.sort).toBe('relevance')
  await navigateByClick(() => view.get('.detail').trigger('click'))
  expect(view.find('.url').exists()).toBe(true)
  expect(view.get('.url').text()).toBe('https://example.test')
  const calls = () =>
    fetchMock.mock.calls.filter(([url]) => String(url).startsWith('/api/search?')).length
  const before = calls()
  await navigateByClick(() => view.get('.return').trigger('click'))
  expect(view.find('.result').exists()).toBe(true)
  expect(calls()).toBe(before)
  await navigateByClick(() => view.get('.find button').trigger('click'))
  await flushPromises()
  expect(view.find('#firstTip').exists()).toBe(false)
})

test('移动导航直达工具、榜单和个人中心', async () => {
  const { view } = await openPortal()
  await navigateByClick(() => view.findAll('#bottom button')[1].trigger('click'))
  await vi.waitFor(() => expect(view.find('.tool').exists()).toBe(true))
  expect(view.get('.tool').text()).toContain('图像工具')
  await view.get('.chip:last-child').trigger('click')
  expect(view.get('.chip:last-child').attributes('aria-pressed')).toBe('true')
  await router.push('/github')
  await flushPromises()
  expect(view.get('.tool').text()).toContain('demo/repo')
  await view.get('.chip:last-child').trigger('click')
  await flushPromises()
  expect(view.get('.chip:last-child').attributes('aria-pressed')).toBe('true')
  await router.push('/points')
  await flushPromises()
  expect(view.get('.balance-value').text()).toContain('0')
  await navigateByClick(() => view.get('.logo').trigger('click'))
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('home')
})

test('搜索页内改成空关键词时，缓存页回到首页', async () => {
  const { view } = await openPortal()
  await router.push('/search?keyword=vue')
  await flushPromises()
  expect(view.find('.result').exists()).toBe(true)
  await router.push('/search?keyword=%20')
  await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('home'))
})

test('退出后迟到的未读数不恢复红点', async () => {
  const { view, pinia, fetchMock } = await openPortal()
  const session = useSessionStore(pinia)
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  session.user = { ...user, id: 'other' }
  await flushPromises()
  session.user = undefined
  slow.reply({ count: 9 })
  await flushPromises()
  expect(view.find('#msgBtn i').exists()).toBe(false)
})

test('慢搜索提示随后消失，当前会话的解锁标记可补充列表状态', async () => {
  const { view, pinia, fetchMock } = await openPortal()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    await router.push('/search?keyword=slow')
    await vi.advanceTimersByTimeAsync(4000)
    expect(view.get('.end').text()).toContain('仍在等待')
    slow.reply({ items: [resource] })
    await flushPromises()
    expect(view.get('.end').text()).toContain('没有更多了')
    expect(view.get('.result').text()).not.toContain('已解锁')
    useSessionStore(pinia).unlocked.add(resource.id)
    await flushPromises()
    expect(view.get('.result').text()).toContain('已解锁')
  } finally {
    vi.useRealTimers()
  }
})

test('恢复前台刷新未读计数，迟到的旧计数不能重新点亮红点', async () => {
  const { view, fetchMock } = await openPortal()
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  const before = fetchMock.mock.calls.length
  document.dispatchEvent(new Event('visibilitychange'))
  expect(fetchMock).toHaveBeenCalledTimes(before)
  hidden.mockReturnValue(false)
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  document.dispatchEvent(new Event('visibilitychange'))
  fetchMock.mockResolvedValueOnce(Response.json({ count: 0 }))
  document.dispatchEvent(new Event('visibilitychange'))
  await flushPromises()
  expect(view.find('#msgBtn i').exists()).toBe(false)
  slow.reply({ count: 5 })
  await flushPromises()
  expect(view.find('#msgBtn i').exists()).toBe(false)
})

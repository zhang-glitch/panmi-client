// @vitest-environment jsdom
import { choose, mockConfirm } from '../fields'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, test, vi } from 'vitest'
import { router } from '@/router'
import App from '@/App.vue'
import { useSiteStore } from '@/stores/site'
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
      case '/api/notices/latest':
        return Response.json({ notice: null })
      case '/api/notices':
        return Response.json({ items: [{ id: 'a', title: '公开公告', body: '公开正文' }] })
      case '/api/tools/mine':
      case '/api/points/transactions':
      case '/api/messages':
        return Response.json({ items: [] })
      case '/api/search/hot-keywords':
        return Response.json({ items: ['绘画'] })
      case '/api/search':
        return Response.json({ items: [{ ...resource, isUnlocked: true }], partial: true })
      case '/api/resource/file':
        return Response.json({ ...resource, balance: 0, isUnlocked: true })
      case '/api/resource/file/detail':
        return Response.json({ url: 'https://example.test' })
      case '/api/resources/unlocked':
        return Response.json({ items: [] })
      case '/api/points/balance':
        return Response.json({ balance: 0, signedToday: true })
      case '/api/tools':
        return Response.json({
          items: [{ tags: [], id: 'a', name: '图像工具', url: 'https://example.test' }],
        })
      case '/api/github/rankings/top/results':
      case '/api/github/rankings/new/results':
        return Response.json({
          fetchedAt: '2026-12-15',
          period: 'lastWeek',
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

test('内容区与站点配置只显示一次失败，缓存页离开时释放重试入口，返回可一起恢复', async () => {
  const { pinia, view, fetchMock } = await openPortal()
  const site = useSiteStore(pinia)
  site.failed = true
  fetchMock.mockResolvedValueOnce(Response.json({ message: '网络异常' }, { status: 503 }))
  await router.push('/tools')
  await vi.waitFor(() => expect(view.get('.catalog-results .retry-note').text()).toContain('网络异常'))
  expect(view.findAll('.retry-note')).toHaveLength(1)
  await router.push('/')
  await flushPromises()
  expect(view.get('.retry-note').text()).toContain('站点配置暂不可用')
  await router.push('/tools')
  await flushPromises()
  expect(view.findAll('.retry-note')).toHaveLength(1)
  await view.get('.catalog-results .page-retry').trigger('click')
  await flushPromises()
  expect(site.failed).toBe(false)
  expect(view.find('.retry-note').exists()).toBe(false)
  expect(view.text()).toContain('图像工具')
})

test('只有投稿读取失败时原地重试，不重复读取成功的站点配置', async () => {
  const { view, fetchMock } = await openPortal()
  await router.push('/tools')
  await vi.waitFor(() => expect(view.text()).toContain('图像工具'))
  fetchMock.mockResolvedValueOnce(Response.json({ message: '网络异常' }, { status: 503 }))
  await view.get('.library-tabs [aria-label="我的投稿"]').trigger('click')
  await flushPromises()
  expect(view.get('.record-footer.initial-load .fill-retry').text()).toContain('网络异常')
  fetchMock.mockClear()
  await view.get('.record-footer .page-retry').trigger('click')
  await flushPromises()
  expect(view.find('.retry-note').exists()).toBe(false)
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/tools/mine'])
})

test('仅站点配置失败时，依赖配置的榜单在首屏重试，可用页面不再追加整屏占位', async () => {
  const { pinia, view } = await openPortal()
  const site = useSiteStore(pinia)
  site.config = undefined
  site.failed = true
  await flushPromises()
  expect(view.get('.retry-note').classes()).not.toContain('fill-retry')
  await router.push('/github?view=list')
  await flushPromises()
  expect(view.get('.retry-note').classes()).toContain('fill-retry')
  await view.get('.page-retry').trigger('click')
  await flushPromises()
  expect(site.config).toBeDefined()
  expect(view.get('.content-card').text()).toContain('demo/repo')
  expect(view.find('.retry-note').exists()).toBe(false)
})

test('首页只有在站点明确开启时才挂载作者入口', async () => {
  const { pinia, view } = await openPortal()
  const site = useSiteStore(pinia)
  expect(view.find('.meet-author').exists()).toBe(false)
  site.config = { ...config, site: { ...config.site, authorEntryEnabled: true } }
  await flushPromises()
  expect(view.get('.meet-author').attributes('href')).toBe('/about')
  site.config = { ...config, site: { ...config.site, authorEntryEnabled: false } }
  await flushPromises()
  expect(view.find('.meet-author').exists()).toBe(false)
  expect(view.find('.shortcuts .projects').exists()).toBe(true)
})
test('首页问答随积分配置变化，榜单入口与导航同步，搜索示例沿用主搜索', async () => {
  const { pinia, view } = await openPortal()
  const site = useSiteStore(pinia)
  expect(view.findAll('.faq details')).toHaveLength(6)
  expect(view.find('.explore .projects').exists()).toBe(true)
  expect(view.find('.faq').text()).not.toContain('签到可得')
  expect(view.get('.faq').text()).toContain('确认所需积分')
  const session = useSessionStore(pinia)
  site.config = {
    ...config,
    points: { signin: 0, toolApproved: 6, detailUnlockCost: 0 },
    tools: { ...config.tools, categories: [] },
  }
  await flushPromises()
  expect(view.get('.faq').text()).toContain('当前解锁不扣积分')
  expect(view.find('.faq a[href="/tools"]').exists()).toBe(false)
  expect(view.get('.faq').text()).not.toContain('首次被采纳')
  session.user = { ...user, role: 'admin' }
  site.config = {
    ...config,
    points: { signin: 2, toolApproved: 6, detailUnlockCost: 1 },
    tools: { ...config.tools, githubBoards: [] },
  }
  await flushPromises()
  expect(view.find('a[href="/github"]').exists()).toBe(false)
  expect(view.get('.faq').text()).toContain('当前解锁不扣积分')
  expect(view.get('.faq').text()).not.toContain('首次被采纳')
  session.user = user
  await flushPromises()
  expect(view.get('.faq').text()).toContain('首次解锁每条资料需 1 积分')
  expect(view.get('.faq').text()).toContain('每日签到可得 2 积分')
  expect(view.get('.faq').text()).toContain('首次被采纳可得 6 积分')
  await view.get('.start').trigger('click')
  const modal = view.get('dialog.site-dialog')
  await modal.get('.dialoghead button').trigger('click')
  await modal.trigger('close')
  await view.get('.start').trigger('click')
  const tips = view.get('dialog.site-dialog')
  await tips.findAll('.topics button')[1].trigger('click')
  expect(tips.get('.example').text()).toContain('项目周报')
  await tips.findAll('.topics button')[0].trigger('click')
  await tips.trigger('click')
  await tips.trigger('close')
  expect(view.find('.site-dialog').exists()).toBe(false)
  await view.get('.start').trigger('click')
  await navigateByClick(() => view.get('.example').trigger('click'))
  expect(router.currentRoute.value.query.keyword).toBe('摄影入门')
  await router.push('/')
  await flushPromises()
  expect(view.find('.site-dialog').exists()).toBe(false)
})
test('精选内容和全部问答一致，按分类和正文筛选，问答随公开配置变化', async () => {
  const { pinia, view, fetchMock } = await openPortal()
  const home = view.findAll('.faq details').map((row) => row.text())
  await navigateByClick(() => view.get('.all-questions').trigger('click'))
  expect(document.title).toContain('全部问答')
  expect(view.findAll('.topic')).toHaveLength(5)
  const all = view.findAll('.topic details').map((row) => row.text())
  expect(all).toHaveLength(22)
  expect(all).toEqual(expect.arrayContaining(home))
  expect(view.get('.topic a[target="_blank"]').attributes('href')).toBe(config.site.feedbackTarget)
  const input = view.get('.lookup input')
  fetchMock.mockClear()
  await view.findAll('.categories button')[2].trigger('click')
  expect(view.findAll('.topic')).toHaveLength(1)
  expect(view.get('.topic h2').text()).toBe('搜索与使用')
  await input.setValue('  ppt ')
  expect(view.findAll('.topic details[open]')).toHaveLength(1)
  expect(view.get('.topic details p').text()).toContain('项目周报')
  expect(view.get('.topic mark').text()).toBe('PPT')
  await input.setValue('积分')
  expect(view.get('.topic summary mark').text()).toBe('积分')
  await view.findAll('.categories button')[3].trigger('click')
  expect(view.get('.result-count').text()).toContain(
    '找到 ' + view.findAll('.topic details').length + ' 个相关问题',
  )
  await view.get('.lookup button').trigger('click')
  expect(view.findAll('.topic details[open]')).toHaveLength(0)
  await input.setValue('.*[找不到这个词')
  expect(view.get('.no-match').text()).toContain('没有匹配')
  await view.get('.no-match button').trigger('click')
  expect(view.findAll('.topic details')).toHaveLength(22)
  expect(fetchMock).not.toHaveBeenCalled()
  const site = useSiteStore(pinia)
  site.config = {
    ...config,
    site: { ...config.site, feedbackTarget: '' },
    tools: { ...config.tools, categories: [], githubBoards: [] },
  }
  await flushPromises()
  expect(view.findAll('.topic details')).toHaveLength(21)
  expect(view.find('.topic a[target="_blank"]').exists()).toBe(false)
  expect(view.get('.answers').text()).toContain('暂未开放投稿')
  expect(view.get('.answers').text()).not.toContain('GitHub')
  site.config = undefined
  await flushPromises()
  expect(view.get('.answers').text()).toContain('确认所需积分')
})
test('页脚指向全部问答，阅读后能直达个人记录和工具库', async () => {
  const { view } = await openPortal()
  expect(view.get('.footer .signature p').text()).toContain('一次搜索，汇集多个来源的公开资料')
  expect(view.get('.footer .support p').text()).toContain('推荐工具、反馈问题')
  expect(view.findAll('.foot-main h3').map((title) => title.text())).toEqual([
    '探索',
    '帮助与联系',
    '支持盘觅',
  ])
  for (const to of ['/account?tab=unlocked', '/tools', '/account?tab=submissions']) {
    await navigateByClick(() => view.get('.foot-links a[href="/faq"]').trigger('click'))
    await navigateByClick(() => view.get('.topic a[href="' + to + '"]').trigger('click'))
    expect(router.currentRoute.value.fullPath).toBe(to)
    expect(view.find('.site-dialog').exists()).toBe(false)
  }
})
test('赞助只在主动展开时加载对应图片，切换后可恢复，关闭不请求支付或积分接口', async () => {
  const { view, fetchMock } = await openPortal()
  expect(view.find('.support-dialog').exists()).toBe(false)
  fetchMock.mockClear()
  await view.get('.support button').trigger('click')
  const dialog = view.get('dialog.support-dialog')
  expect(dialog.get('img').attributes('alt')).toBe('微信支付收款码')
  await dialog.get('img').trigger('error')
  expect(dialog.get('[role=alert]').text()).toContain('未能加载')
  await dialog.get('.alipay').trigger('click')
  expect(dialog.get('img').attributes('alt')).toBe('支付宝收款码')
  expect(dialog.find('figcaption').exists()).toBe(false)
  await dialog.get('.wechat').trigger('click')
  expect(dialog.get('img').attributes('alt')).toBe('微信支付收款码')
  await dialog.trigger('close')
  expect(view.find('.support-dialog').exists()).toBe(false)
  expect(fetchMock).not.toHaveBeenCalled()
})
test('空关键词回首页，配置重试、主题、消息与会话联动', async () => {
  const { pinia, view } = await openPortal()
  expect(document.title).toContain('测试站点')
  expect(view.get('#firstTip').text()).toContain('初次访问')
  await view.get('#firstTip button').trigger('click')
  expect(localStorage.getItem('panmi-visited')).toBe('1')
  expect(view.get('.foot-links a[target="_blank"]').attributes('href')).toBe(config.site.feedbackTarget)
  await view.get('.foot-links button').trigger('click')
  expect(view.get('dialog').element.open).toBe(true)
  await flushPromises()
  expect(view.get('dialog').text()).toContain('公开公告')
  await view.get('.dialoghead button').trigger('click')
  expect(view.get('dialog').element.open).toBe(false)
  await view.get('dialog').trigger('close')
  expect(view.find('dialog .inbox').exists()).toBe(false)
  expect(view.find('#msgBtn i').exists()).toBe(true)
  await view.get('#msgBtn').trigger('click')
  await flushPromises()
  expect(view.get('#panel').text()).toContain('暂无消息')
  expect(view.get('#msgBtn').attributes('aria-expanded')).toBe('true')
  await view.get('#panel').trigger('keydown', { key: 'Escape' })
  expect(view.get('#msgBtn').attributes('aria-expanded')).toBe('false')
  await view.get('#msgBtn').trigger('click')
  await view.get('#msgBtn').trigger('click')
  expect(view.find('#panel').exists()).toBe(false)
  const theme = view.get('[aria-label^="主题切换"]')
  await theme.trigger('click')
  document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await flushPromises()
  expect(view.find('#panel').exists()).toBe(false)
  await theme.trigger('click')
  window.dispatchEvent(new Event('scroll'))
  await flushPromises()
  expect(view.get('#panel').classes()).toContain('theme-panel')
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
  expect(view.get('.result').text()).not.toContain('已解锁')
  expect(view.find('.result .entry-arrow').exists()).toBe(true)
  expect(view.find('.search-update').exists()).toBe(false)
  expect(view.text()).not.toContain('重新搜索')
  await view.get('form.query').trigger('submit')
  await flushPromises()
  await navigateByClick(() => choose(view, 'relevance', 1))
  expect(router.currentRoute.value.query.sort).toBe('relevance')
  await navigateByClick(() => view.get('.detail').trigger('click'))
  expect(view.get('.shared-link a').attributes('href')).toBe('https://example.test')
  expect(view.get('.shared-link').text()).not.toContain('https://example.test')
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
  await navigateByClick(() => view.findAll('#bottom a')[1].trigger('click'))
  await vi.waitFor(() => expect(view.find('.content-card').exists()).toBe(true))
  expect(view.get('.content-card').text()).toContain('图像工具')
  await view.get('.chip:last-child').trigger('click')
  expect(view.get('.chip:last-child').attributes('aria-pressed')).toBe('true')
  await router.push('/github?view=list')
  await flushPromises()
  expect(view.get('.content-card').text()).toContain('demo/repo')
  await navigateByClick(() => view.get('.chip:last-child').trigger('click'))
  expect(view.get('.chip:last-child').attributes('aria-pressed')).toBe('true')
  await router.push('/account?tab=transactions')
  expect(router.currentRoute.value.fullPath).toBe('/account?tab=transactions')
  await router.push('/account')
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

test('慢搜索提示随后消失，刷新后已解锁资源仍显示统一入口', async () => {
  const { view, fetchMock } = await openPortal()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    await router.push('/search?keyword=slow')
    await vi.advanceTimersByTimeAsync(4000)
    expect(view.get('.end').text()).toContain('仍在等待')
    slow.reply({ items: [resource] })
    await flushPromises()
    expect(view.find('.page-finished').exists()).toBe(false)
    expect(view.get('.result').text()).not.toContain('已解锁')
    const refresh = pendingResponse()
    fetchMock.mockReturnValueOnce(refresh.promise)
    await router.push('/search?keyword=slow&range=week')
    await vi.advanceTimersByTimeAsync(4000)
    expect(view.get('.refresh-progress').text()).toContain('仍在等待')
    refresh.reply({ items: [{ ...resource, isUnlocked: true }] })
    await flushPromises()
    expect(view.get('.result').text()).not.toContain('已解锁')
    expect(view.find('.result .entry-arrow').exists()).toBe(true)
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
  const original = fetchMock.getMockImplementation()!
  let unread = 0
  fetchMock.mockImplementation(async (url, options) => {
    if (url === '/api/messages/unread-count')
      return ++unread === 1 ? slow.promise : Response.json({ count: 0 })
    return original(url, options)
  })
  document.dispatchEvent(new Event('visibilitychange'))
  await flushPromises()
  document.dispatchEvent(new Event('visibilitychange'))
  await flushPromises()
  expect(unread).toBe(2)
  expect(view.find('#msgBtn i').exists()).toBe(false)
  slow.reply({ count: 5 })
  await flushPromises()
  expect(view.find('#msgBtn i').exists()).toBe(false)
})
test('审核、到账和举报消息跳转指定页面并收起面板，审核只读本人投稿', async () => {
  const { view, fetchMock, pinia } = await openPortal()
  const site = useSiteStore(pinia)
  site.config = {
    ...config,
    tools: {
      ...config.tools,
      githubBoards: [{ source: 'trending', template: 'launch', id: 'tr', name: '趋势' }],
    },
  }
  await flushPromises()
  expect(view.get('#bottom').text()).toContain('GitHub 榜')
  for (const [type, path] of [
    ['tool', '/account?tab=submissions'],
    ['redeem', '/account?tab=transactions'],
    ['report', '/resource/file'],
  ]) {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        items: [{ type, id: 'msg', targetId: 'file', title: '处理结果', body: '正文', read: true }],
      }),
    )
    await view.get('#msgBtn').trigger('click')
    await flushPromises()
    const details = view.get('#panel details')
    details.element.setAttribute('open', '')
    await details.trigger('toggle')
    await flushPromises()
    await navigateByClick(() => view.get('#panel a').trigger('click'))
    expect(router.currentRoute.value.fullPath).toBe(path)
    expect(view.find('#panel').exists()).toBe(false)
  }
  expect(fetchMock.mock.calls.map(([url]) => url)).toContain('/api/tools/mine')
})
test('工具库投稿离开保护，成功后就地切换到我的投稿', async () => {
  const { view, fetchMock } = await openPortal()
  await router.push('/tools')
  await flushPromises()
  await view.get('.library .primary').trigger('click')
  await view.get('.library dialog .buttonrow button').trigger('click')
  await view.get('.library .primary').trigger('click')
  const form = view.get('.library form')
  await form.get('input').setValue('画笔')
  mockConfirm().mockReturnValue(false)
  await router.push('/account')
  expect(router.currentRoute.value.path).toBe('/tools')
  await form.get('input[type=url]').setValue('https://example.test/pencil')
  await form.get('textarea').setValue('绘图')
  await choose(form, 'pic')
  await form.trigger('submit')
  await flushPromises()
  expect(router.currentRoute.value.fullPath).toBe('/tools')
  expect(view.get('.library-tabs [aria-pressed=true]').text()).toBe('我的投稿')
  expect(fetchMock.mock.calls.map(([url]) => url)).toContain('/api/tools/mine')
  expect(
    fetchMock.mock.calls.filter(([url, options]) => url === '/api/tools' && options?.method === 'POST'),
  ).toHaveLength(1)
  const reads = () => fetchMock.mock.calls.filter(([url]) => url === '/api/tools/mine').length
  const initial = reads()
  await router.push('/')
  await flushPromises()
  await router.push('/tools')
  await flushPromises()
  expect(view.get('.library-tabs [aria-pressed=true]').text()).toBe('我的投稿')
  expect(reads()).toBe(initial)
  await router.push('/')
  await flushPromises()
  useSessionStore().accountCache.submissions.clear()
  await router.push('/tools')
  await flushPromises()
  expect(reads()).toBe(initial + 1)
})

test('运行时切换入口只保留一处，移除最后一项清空面板', async () => {
  const { view, pinia } = await openPortal()
  const image = view.get('.qr-rail img').element
  await router.push('/?query=next')
  await flushPromises()
  expect(view.get('.qr-rail img').element).toBe(image)
  await router.push('/tools')
  await flushPromises()
  expect(view.get('.qr-rail img').element).toBe(image)
  vi.stubGlobal('innerWidth', 767)
  window.dispatchEvent(new Event('resize'))
  await flushPromises()
  expect(view.findAll('.qr-rail img')).toHaveLength(1)
  useSiteStore(pinia).config = { ...config, site: { ...config.site, qrCodes: [] } }
  await flushPromises()
  expect(view.find('.qr-rail').exists()).toBe(false)
})

test('首次打开后台限流时保持待确认，倒计时结束自动显示管理员配置', async () => {
  stubDialogs()
  vi.stubGlobal('scrollTo', vi.fn())
  let checks = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => {
      if (path === '/api/config/public') return Response.json(config)
      if (path === '/api/me') {
        if (++checks === 1) return Response.json({}, { status: 429, headers: { 'Retry-After': '2' } })
        return Response.json({ ...user, role: 'admin' })
      }
      if (path === '/api/admin/config/rate_limit_config')
        return Response.json(
          {
            key: 'rate_limit_config',
            total: { id: 'global', name: '总额度', guest: 240, user: 480 },
            routes: [],
            overrides: {},
          },
          { headers: { ETag: '"1"' } },
        )
      return Response.json({ count: 0 })
    }),
  )
  await router.push('/admin/limits')
  vi.useFakeTimers()
  const view = mount(App, { global: { plugins: [createPinia(), router] } })
  await vi.advanceTimersByTimeAsync(0)
  expect(view.get('.session-retry').text()).toContain('2 秒')
  expect(view.text()).toContain('正在确认管理员身份')
  expect(view.text()).not.toContain('管理员登录')
  await vi.advanceTimersByTimeAsync(2000)
  await flushPromises()
  expect(checks).toBe(2)
  expect(view.text()).toContain('总额度')
  expect(view.find('.session-retry').exists()).toBe(false)
})

test('复核遇到 429 按 Retry-After 等待，保留会话，复核成功后才展示私人页面', async () => {
  const { view, pinia, fetchMock } = await openPortal()
  const session = useSessionStore(pinia)
  session.accountCache.unlocked.writer()({ items: [] })
  vi.useFakeTimers()
  try {
    fetchMock.mockResolvedValueOnce(
      Response.json(
        { code: 'RATE_LIMITED' },
        {
          status: 429,
          headers: { 'Retry-After': '2' },
        },
      ),
    )
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(document.documentElement.hasAttribute('data-checking-session')).toBe(true)
    expect(view.get('.session-check').text()).toContain('2 秒')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(view.get('.session-check').text()).toContain('1 秒')
    fetchMock.mockResolvedValueOnce(Response.json(user))
    await vi.advanceTimersByTimeAsync(1000)
    await flushPromises()
    expect(document.documentElement.hasAttribute('data-checking-session')).toBe(false)
    expect(session.accountCache.unlocked.read()).toEqual({ items: [] })
  } finally {
    vi.useRealTimers()
  }
})

test('连续限流暂停自动复核，手动确认前继续遮挡私人页面', async () => {
  const { view, fetchMock } = await openPortal()
  vi.useFakeTimers()
  const original = fetchMock.getMockImplementation()!
  let checks = 0
  fetchMock.mockImplementation(async (url, options) => {
    if (url === '/api/me?avatar=0' && ++checks <= 2)
      return Response.json({}, { status: 429, headers: { 'Retry-After': '1' } })
    return original(url, options)
  })
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(3000)
  expect(document.documentElement.hasAttribute('data-checking-session')).toBe(true)
  expect(view.text()).toContain('已暂停自动确认')
  const cancel = new Event('cancel', { cancelable: true })
  view.get('dialog.session-paused').element.dispatchEvent(cancel)
  expect(cancel.defaultPrevented).toBe(true)
  expect(view.get('dialog.session-paused').attributes()).toHaveProperty('open')
  await view.get('.session-paused button').trigger('click')
  await flushPromises()
  expect(checks).toBe(3)
  expect(document.documentElement.hasAttribute('data-checking-session')).toBe(false)
})

test.each([401, 403, 200])(
  '复核断网后继续遮挡内容，重试确认身份失效或降权才清空原页面 (%i)',
  async (status) => {
    const { view, pinia, fetchMock } = await openPortal()
    const session = useSessionStore(pinia)
    session.user = { ...user, role: 'admin' }
    await flushPromises()
    session.accountCache.unlocked.writer()({ items: [] })
    const original = fetchMock.getMockImplementation()!
    let checks = 0
    fetchMock.mockImplementation(async (url, options) => {
      if (url !== '/api/me?avatar=0') return original(url, options)
      if (++checks === 1) throw new TypeError('offline')
      return Response.json(status === 200 ? user : {}, { status })
    })
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(view.get('.session-paused').text()).toContain('暂时无法连接服务')
    expect(document.documentElement.hasAttribute('data-checking-session')).toBe(true)
    expect(session.accountCache.unlocked.read()).toEqual({ items: [] })
    await view.get('.session-paused button').trigger('click')
    await flushPromises()
    expect(checks).toBe(2)
    expect(document.documentElement.hasAttribute('data-checking-session')).toBe(false)
    expect(session.user?.role).toBe(status === 200 ? 'user' : undefined)
    expect(session.pauseReason).toBeUndefined()
    expect(session.accountCache.unlocked.read()).toBeUndefined()
  },
)

test('游客确认暂停后可手动恢复身份', async () => {
  const { view, pinia } = await openPortal()
  const session = useSessionStore(pinia)
  session.expire(false)
  session.pauseReason = 'cancelled'
  await flushPromises()
  await view.get('.session-retry button').trigger('click')
  await flushPromises()
  expect(session.user?.id).toBe(user.id)
  expect(session.retryPaused).toBe(false)
})

test.each(['同账号', '换账号', '已过期'])('详情复核只由当前布局读取数据（%s）', async (scenario) => {
  const { view, fetchMock } = await openPortal()
  await router.push('/resource/file')
  await flushPromises()
  const original = fetchMock.getMockImplementation()!
  fetchMock.mockClear()
  fetchMock.mockImplementation(async (url, options) => {
    if (url === '/api/me?avatar=0')
      return scenario === '已过期'
        ? Response.json({}, { status: 401 })
        : Response.json({ ...user, id: scenario === '换账号' ? 'other' : user.id, balance: 5 })
    if (url === '/api/resource/file')
      return Response.json(scenario === '已过期' ? resource : { ...resource, balance: 5 })
    return original(url, options)
  })
  document.dispatchEvent(new Event('visibilitychange'))
  await flushPromises()
  const paths = fetchMock.mock.calls.map(([url]) => url)
  expect(paths.filter((path) => String(path).startsWith('/api/me?'))).toEqual(['/api/me?avatar=0'])
  expect(paths.filter((path) => path === '/api/resource/file')).toHaveLength(
    scenario === '同账号' ? 0 : 1,
  )
  expect(paths.filter((path) => path === '/api/messages/unread-count')).toHaveLength(
    scenario === '已过期' ? 0 : 1,
  )
  expect(view.get('.resource-card').text()).toContain(
    scenario === '同账号' ? '已解锁' : scenario === '已过期' ? '登录后查看链接' : '当前 5 积分',
  )
})

test('后台复核完成前遮挡私人页面，身份失效后消除链接和旧请求', async () => {
  const { view, pinia, fetchMock } = await openPortal()
  await router.push('/resource/file')
  await flushPromises()
  expect(view.find('.shared-link a').exists()).toBe(true)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(document.documentElement.hasAttribute('data-checking-session')).toBe(true)
  slow.reply({}, 401)
  await flushPromises()
  expect(document.documentElement.hasAttribute('data-checking-session')).toBe(false)
  expect(view.find('.shared-link a').exists()).toBe(false)
  expect(useSessionStore(pinia).login).toBe(false)
  document.dispatchEvent(new Event('visibilitychange'))
})

test.each([
  [401, 'LOGIN_REQUIRED'],
  [403, 'USER_BANNED'],
] as const)('后台计数 %i 静默失效并取消并发读取', async (status, code) => {
  const { view, pinia, fetchMock } = await openPortal()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  await view.get('#msgBtn').trigger('click')
  const signal = fetchMock.mock.calls.at(-1)![1]!.signal!
  const session = useSessionStore(pinia)
  fetchMock.mockResolvedValueOnce(Response.json({ code }, { status }))
  session.inboxRevision++
  await flushPromises()
  expect(signal.aborted).toBe(true)
  expect(session.user).toBeUndefined()
  expect(session.login).toBe(false)
  expect(view.find('#panel').exists()).toBe(false)
  session.user = user
  slow.reply({}, 401)
  await flushPromises()
  expect(session.user).toEqual(user)
})

test('个人中心切换栏目及从详情返回，复用同账号记录和余额，换号后重新读取', async () => {
  const { pinia, fetchMock, view } = await openPortal()
  const requests = (path: string) =>
    fetchMock.mock.calls.filter(([url]) => String(url).includes(path)).length
  for (const target of [
    '/account',
    '/account?tab=transactions',
    '/resource/file',
    '/account',
    '/account?tab=transactions',
  ]) {
    await router.push(target)
    await flushPromises()
  }
  expect(requests('/points/balance')).toBe(1)
  expect(requests('/resources/unlocked')).toBe(1)
  expect(requests('/points/transactions')).toBe(1)
  expect(view.get('.balance-value').text()).toBe('0')
  expect(view.find('.account-content .brand-loading').exists()).toBe(false)
  useSessionStore(pinia).user = { ...user, id: 'next' }
  await flushPromises()
  expect(requests('/points/transactions')).toBe(2)
  expect(requests('/points/balance')).toBe(2)
})

test('从主导航重回 GitHub 榜沿用视图和筛选，不因其他路由参数发起新请求', async () => {
  const { fetchMock, view } = await openPortal()
  await router.push('/github?board=new&view=list')
  await flushPromises()
  const card = view.get('.content-card').element
  await router.push('/account?tab=settings')
  await flushPromises()
  await navigateByClick(() => view.findAll('#bottom a')[2].trigger('click'))
  expect(router.currentRoute.value.fullPath).toBe('/github?board=new&view=list')
  expect(view.get('.content-card').element).toBe(card)
  expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/github/rankings/'))).toHaveLength(
    1,
  )
})

test('窗口滚动关闭消息，面板滚动仍可继续读', async () => {
  const { view } = await openPortal()
  await view.get('#msgBtn').trigger('click')
  await flushPromises()
  await view.get('#panel').trigger('scroll')
  // 挂载容器未接入文档树，另用 body 验证冒泡的元素滚动不会关闭浮层。
  document.body.dispatchEvent(new Event('scroll', { bubbles: true }))
  await flushPromises()
  expect(view.find('#panel').exists()).toBe(true)
  vi.stubGlobal('scrollY', 80)
  window.dispatchEvent(new Event('scroll'))
  await flushPromises()
  expect(view.find('#panel').exists()).toBe(false)
  await view.get('#msgBtn').trigger('click')
  await flushPromises()
  expect(view.find('#panel').exists()).toBe(true)
  vi.stubGlobal('scrollY', 0)
  document.dispatchEvent(new Event('scroll', { bubbles: true }))
  await flushPromises()
  expect(view.find('#panel').exists()).toBe(false)
})

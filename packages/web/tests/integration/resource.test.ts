// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import ResourceView from '@/views/portal/resource/ResourceView.vue'
import { useSessionStore } from '@/stores/session'
import { resource, user } from '../fixtures/portal'
import { setupWeb, stubDialogs } from '../setup'
import { mockHttp, pendingResponse } from '../mocks/http'
import { stubScan } from '../mocks/scan'

setupWeb()
test('解锁回执丢失时只显示核对进度，授权恢复后不再显示失败提示', async () => {
  const { fetchMock, reply } = mockHttp()
  const pinia = createPinia()
  useSessionStore(pinia).user = user
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: ResourceView }],
  })
  await router.push('/')
  reply({ ...resource, balance: 5 })
  const view = mount(ResourceView, { props: { id: resource.id }, global: { plugins: [pinia, router] } })
  await flushPromises()
  const pending = pendingResponse()
  fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockReturnValueOnce(pending.promise)
  await view.get('.resource-actions .primary').trigger('click')
  await flushPromises()
  expect(view.text()).toContain('正在核对解锁结果')
  expect(view.find('.resource-error').exists()).toBe(false)
  expect(view.find('.resource-actions').exists()).toBe(false)
  reply({ url: 'https://example.test/share' })
  pending.reply({ ...resource, balance: 3, isUnlocked: true })
  await flushPromises()
  expect(view.find('.shared-link').exists()).toBe(true)
  expect(view.find('.resource-error').exists()).toBe(false)
  expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(1)
})

test.each(['已授权', '在途', '游客'])('限流倒计时后 401 恢复游客界面（%s概览）', async (scenario) => {
  const { fetchMock, reply } = mockHttp()
  const pinia = createPinia()
  const session = useSessionStore(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: ResourceView }],
  })
  await router.push('/')
  vi.useFakeTimers()
  fetchMock.mockResolvedValueOnce(Response.json({}, { status: 429, headers: { 'Retry-After': '1' } }))
  const startup = session.identify(undefined, 'startup')
  const slow = pendingResponse()
  if (scenario === '在途') fetchMock.mockReturnValueOnce(slow.promise)
  else reply(scenario === '游客' ? resource : { ...resource, isUnlocked: true, balance: 0 })
  reply({}, 401)
  reply(resource)
  const view = mount(ResourceView, { props: { id: resource.id }, global: { plugins: [pinia, router] } })
  await vi.advanceTimersByTimeAsync(1000)
  await startup
  slow.reply({ ...resource, isUnlocked: true, balance: 9 })
  await flushPromises()
  expect(view.text()).toContain('登录后查看链接')
  expect(view.find('.resource-retry').exists()).toBe(false)
  expect(fetchMock).toHaveBeenCalledTimes(scenario === '游客' ? 3 : 4)
})

test('手动重试失败后还焦，用户已移走焦点时不抢焦', async () => {
  const { fetchMock, reply } = mockHttp()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: ResourceView }],
  })
  await router.push('/')
  reply({ ...resource, balance: 0 })
  const view = mount(ResourceView, {
    attachTo: document.body,
    props: { id: resource.id },
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  for (const move of [false, true]) {
    const slow = pendingResponse()
    fetchMock.mockReturnValueOnce(slow.promise)
    const trigger = view.get<HTMLButtonElement>('.resource-retry button')
    trigger.element.focus()
    await trigger.trigger('click')
    if (move) view.get<HTMLButtonElement>('.return').element.focus()
    slow.reply({}, 503)
    await flushPromises()
    expect(document.activeElement).toBe(view.get(move ? '.return' : '.resource-retry button').element)
  }
})
test.each(['复看', '游客'])('首屏故障仅在摘要带账号信息时自动恢复一次（%s）', async (scenario) => {
  const { reply, fetchMock } = mockHttp()
  const pinia = createPinia()
  const session = useSessionStore(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: ResourceView }],
  })
  await router.push('/')
  reply({}, 503)
  const startup = session.identify(undefined, 'startup')
  const owned = scenario === '复看'
  const summary = { ...resource, isUnlocked: true }
  reply(owned ? summary : resource)
  if (owned) {
    reply(user)
    reply(summary)
    reply({ url: 'https://example.test/share' })
  }
  const view = mount(ResourceView, {
    props: { id: resource.id },
    global: { plugins: [pinia, router] },
  })
  await startup
  await flushPromises()
  expect(view.find('.resource-retry').exists()).toBe(false)
  expect(view.text()).toContain(owned ? '已解锁' : '登录后查看链接')
  expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
    '/api/me',
    '/api/resource/file',
    ...(owned ? ['/api/me', '/api/resource/file', '/api/resource/file/detail'] : []),
  ])
  view.unmount()
})

test.each(['复看', '余额为零', '登录失效', '再次限流', '仍不可用'])(
  '摘要已识别账号但首次身份查询失败，重试后%s',
  async (scenario) => {
    const { reply, fetchMock } = mockHttp()
    const pinia = createPinia()
    const session = useSessionStore(pinia)
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: ResourceView }],
    })
    await router.push('/')
    const summary = { ...resource, balance: 0, isUnlocked: scenario === '复看' }
    reply({}, 503)
    await session.identify(undefined, 'startup')
    reply(summary)
    reply({}, 503)
    const view = mount(ResourceView, {
      props: { id: resource.id },
      global: { plugins: [pinia, router] },
    })
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(view.get('.resource-retry').text()).toContain('加载失败')
    expect(view.text()).not.toMatch(/身份|确认登录/)
    expect(view.text()).not.toContain('当前 0 积分')
    expect(view.find('.status').exists()).toBe(false)
    session.identifying = true
    session.retryIn = 3
    await flushPromises()
    expect(view.get('.resource-retry').text()).toContain('3 秒后自动重试')
    expect(view.find('.resource-retry button').exists()).toBe(false)
    session.retryIn = 0
    await flushPromises()
    expect(view.get('.resource-retry').text()).toContain('加载中')
    expect(view.find('.resource-retry button').exists()).toBe(false)
    session.identifying = false
    await flushPromises()
    if (scenario === '再次限流') {
      vi.spyOn(session, 'identify').mockImplementationOnce(async () => {
        session.pauseReason = 'limited'
      })
    } else if (scenario === '登录失效') {
      reply({}, 401)
      reply(resource)
    } else if (scenario === '仍不可用') {
      reply({}, 503)
    } else {
      reply(user)
      reply(summary)
      if (summary.isUnlocked) reply({ url: 'https://example.test/share' })
    }
    await view.get('.resource-retry button').trigger('click')
    await flushPromises()
    const expected = {
      复看: '已解锁',
      余额为零: '去赚积分',
      登录失效: '登录后查看链接',
      再次限流: '点击重试',
      仍不可用: '点击重试',
    }
    if (scenario === '仍不可用') expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(view.text()).toContain(expected[scenario as keyof typeof expected])
    expect(fetchMock.mock.calls.map(([path]) => path)).not.toContain('/api/points/balance')
    expect(fetchMock.mock.calls.some(([path]) => String(path).endsWith('/unlock'))).toBe(false)
    view.unmount()
  },
)

test.each(['退出登录', '切换资源'])('复看时扫码不发请求，%s 后清除二维码与旧链接', async (action) => {
  stubDialogs()
  const { worker } = stubScan()
  const { reply, fetchMock } = mockHttp()
  const pinia = createPinia()
  const session = useSessionStore(pinia)
  session.user = user
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/resource/file', component: ResourceView }],
  })
  await router.push('/resource/file')
  reply({ ...resource, isUnlocked: true })
  reply({ url: 'https://example.test/private', extractionCode: 't123' })
  const view = mount(ResourceView, { props: { id: resource.id }, global: { plugins: [pinia, router] } })
  await flushPromises()
  await view.get('.scan-save').trigger('click')
  // 弹窗不展示提取码原文，保留复制入口。
  expect(view.get('.save-qr .scan-password').text()).toBe('复制提取码')
  expect(worker.postMessage).toHaveBeenCalledWith(
    new TextEncoder().encode('https://example.test/private'),
  )
  expect(fetchMock).toHaveBeenCalledTimes(2)
  reply(resource)
  if (action === '退出登录') session.user = undefined
  else {
    reply({ balance: 4, signedToday: true })
    await view.setProps({ id: 'next' })
  }
  await flushPromises()
  expect(view.find('.save-qr').exists()).toBe(false)
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(view.find('.scan-save').exists()).toBe(false)
  expect(view.find('.shared-link').exists()).toBe(false)
  expect(view.html()).not.toContain('https://example.test/private')
  expect(view.text()).not.toContain('t123')
})

test('直接访问详情，游客重试和登录后不自动扣分，可查看积分或返回首页', async () => {
  const { reply, fetchMock } = mockHttp()
  const pinia = createPinia()
  const session = useSessionStore(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/', '/points', '/resource/file'].map((path) => ({ path, component: ResourceView })),
  })
  await router.push('/resource/file')
  reply({ message: '稍后再试' }, 503)
  const view = mount(ResourceView, { props: { id: resource.id }, global: { plugins: [pinia, router] } })
  await flushPromises()
  expect(view.get('[role=alert]').text()).toContain('稍后再试')
  expect(view.find('.resource-note').exists()).toBe(false)
  reply({ ...resource, sizeBytes: 1024, publishedAt: '2026-12-15T00:00:00Z' })
  await view.get('.resource-error button').trigger('click')
  await flushPromises()
  expect(view.get('.resource-meta time').text()).toContain('2026')
  expect(view.get('.resource-meta').text()).toMatch(/KB/i)
  expect(view.get('.resource-note').text()).toContain('无需重复扣分')
  expect(view.get('.resource-note').text()).toContain('原分享可能过期或被取消')
  expect(view.get('.resource-note').text()).toContain('解锁后点「举报问题」')
  await view.get('.resource-actions .primary').trigger('click')
  expect(session.login).toBe(true)
  reply(resource)
  reply({ balance: 2, signedToday: false })
  session.user = user
  await flushPromises()
  expect(view.get('.resource-actions .primary').text()).toBe('立即解锁')
  expect(fetchMock.mock.calls.every(([, opts]) => !opts?.method)).toBe(true)
  const push = vi.spyOn(router, 'push')
  await view.get('.resource-actions .quiet').trigger('click')
  expect(push).toHaveBeenCalledWith('/points')
  expect(view.get('.return').text()).toBe('返回首页')
  await view.get('.return').trigger('click')
  expect(push).toHaveBeenLastCalledWith('/')
})

test('从已解锁页复看后返回上一条历史记录，不重写原筛选', async () => {
  history.replaceState({ back: '/points?tab=unlocked&keyword=a' }, '')
  try {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/resource/file', component: ResourceView }],
    })
    await router.push('/resource/file')
    const back = vi.spyOn(router, 'back').mockImplementation(() => {})
    mockHttp().reply(resource)
    const view = mount(ResourceView, {
      props: { id: resource.id },
      global: { plugins: [createPinia(), router] },
    })
    expect(view.get('.return').text()).toBe('返回已解锁资源')
    await view.get('.return').trigger('click')
    expect(back).toHaveBeenCalledOnce()
  } finally {
    history.replaceState(null, '')
  }
})

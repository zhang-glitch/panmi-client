// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import ResourceView from '@/views/portal/resource/ResourceView.vue'
import { useSessionStore } from '@/stores/session'
import { resource, user } from '../fixtures/portal'
import { setupWeb, stubDialogs } from '../setup'
import { mockHttp } from '../mocks/http'
import { stubScan } from '../mocks/scan'

setupWeb()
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
  await view.get('.link').trigger('click')
  await flushPromises()
  expect(view.get('.resource-meta time').text()).toContain('2026')
  expect(view.get('.resource-meta').text()).toMatch(/KB/i)
  expect(view.get('.resource-note').text()).toContain('无需重复扣分')
  expect(view.get('.resource-note').text()).toContain('解锁后提交举报')
  await view.get('.resource-actions .primary').trigger('click')
  expect(session.login).toBe(true)
  reply(resource)
  reply({ balance: 2, signedToday: false })
  session.user = user
  await flushPromises()
  expect(view.get('.resource-actions .primary').text()).toBe('解锁链接')
  expect(fetchMock.mock.calls.every(([, opts]) => !opts?.method)).toBe(true)
  const push = vi.spyOn(router, 'push')
  await view.get('.resource-actions .quiet').trigger('click')
  expect(push).toHaveBeenCalledWith('/points')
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

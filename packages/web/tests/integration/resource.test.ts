// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import ResourceView from '@/views/resource/ResourceView.vue'
import { useSessionStore } from '@/stores/session'
import { resource, user } from '../fixtures/portal'
import { setupWeb } from '../setup'
import { mockHttp } from '../mocks/http'

setupWeb()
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
  reply(resource)
  await view.get('.link').trigger('click')
  await flushPromises()
  await view.get('.resource-actions .primary').trigger('click')
  expect(session.login).toBe(true)
  reply(resource)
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

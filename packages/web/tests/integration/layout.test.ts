// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import { mount, flushPromises } from '@vue/test-utils'
import App from '@/App.vue'
import { portalRoute } from '@/router/portal'
import { setupWeb } from '../setup'
import { config } from '../fixtures/portal'

setupWeb()
test('离开门户时卸载页面与导航，返回首页时恢复首页样式', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [portalRoute, { path: '/outside', component: { template: '<p>独立页面</p>' } }],
  })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/api/config/public' ? Response.json(config) : Response.json({}, { status: 503 }),
    ),
  )
  await router.push('/')
  const view = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  expect(document.body.classList.contains('landing')).toBe(true)
  expect(view.find('header').exists()).toBe(true)
  await router.push('/outside')
  expect(view.text()).toBe('独立页面')
  expect(document.body.classList.contains('landing')).toBe(false)
  await router.push('/')
  expect(view.find('#main').exists()).toBe(true)
  expect(document.body.classList.contains('landing')).toBe(true)
  view.unmount()
  expect(document.body.classList.contains('landing')).toBe(false)
})

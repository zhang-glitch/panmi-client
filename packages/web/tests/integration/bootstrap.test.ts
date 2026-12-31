// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils'
import { test, vi, expect } from 'vitest'
import { setupWeb } from '../setup'
import { config } from '../fixtures/portal'
import { router } from '@/router'

vi.mock('@/styles/element', () => ({}))
vi.mock('element-plus/es/components/dialog/style/css', () => ({}))
vi.mock('element-plus', async (original) => ({
  ...(await original<typeof import('element-plus')>()),
  ElDialog: { template: '<div role="dialog">{{title}}<slot/></div>', props: ['title'] },
}))
setupWeb()
test('从真实入口启动，热词接口不可用时回退到配置，游客不查未读数', async () => {
  document.body.innerHTML = '<div id="app"></div>'
  vi.stubGlobal('scrollTo', vi.fn())
  const fetchMock = vi.fn<typeof fetch>(async (url) =>
    String(url) === '/api/config/public' ? Response.json(config) : Response.json({}, { status: 503 }),
  )
  vi.stubGlobal('fetch', fetchMock)
  await import('@/main')
  await router.isReady()
  const route = router.currentRoute.value
  expect(
    router.options.scrollBehavior!(
      { ...route, name: 'search' },
      { ...route, name: 'resource' },
      { top: 90, left: 0 },
    ),
  ).toBe(false)
  expect(router.options.scrollBehavior!(route, route, { top: 93, left: 0 })).toEqual({
    top: 93,
    left: 0,
  })
  const root = document.documentElement
  for (const key of ['ArrowRight', 'Tab']) {
    document.dispatchEvent(new Event('pointerdown'))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(root.dataset.pointer).toBe('')
    document.dispatchEvent(new KeyboardEvent('keydown', { key }))
    expect(root.dataset.pointer).toBeUndefined()
  }
  await flushPromises()
  expect(document.querySelector('.words')?.textContent).toContain('默认热词')
  expect(document.querySelector('[role=dialog]')).toBeNull()
  document.querySelector<HTMLButtonElement>('.login')?.click()
  await vi.dynamicImportSettled()
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')?.textContent).toContain('微信扫码登录'),
  )
  expect(fetchMock.mock.calls.map(([url]) => url)).not.toContain('/api/messages/unread-count')
})

test('手机个人中心跨栏目定位到页首，浏览器返回仍恢复保存的位置', () => {
  const route = { ...router.currentRoute.value, name: 'account', path: '/account', query: {} }
  const details = { ...route, query: { tab: 'submissions' } }
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const scroll = router.options.scrollBehavior!
  expect(scroll(details, route, null)).toEqual({ top: 0 })
  expect(scroll(route, details, { top: 150, left: 0 })).toEqual({ top: 150, left: 0 })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  expect(scroll(details, route, null)).toBe(false)
})

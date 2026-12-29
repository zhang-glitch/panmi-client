// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { createRouter, createMemoryHistory } from 'vue-router'
import { mount, flushPromises } from '@vue/test-utils'
import App from '@/App.vue'
import { portalRoute } from '@/router/portal'
import { setupWeb, stubDialogs } from '../setup'
import AdminLayout from '@/layouts/admin/AdminLayout.vue'
import { useSessionStore } from '@/stores/session'
import { user } from '../fixtures/portal'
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

test('公告详情与关闭，十三个热词全部直接展示并导航，主题面板键盘循环', async () => {
  stubDialogs()
  const router = createRouter({ history: createMemoryHistory(), routes: [portalRoute] })
  const words = Array.from({ length: 13 }, (_, i) => '热词' + i)
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      Response.json(
        url.endsWith('/config/public')
          ? config
          : url.endsWith('/notices/latest')
            ? { notice: { id: '1', title: '最新', body: '全文', publishedAt: '2026-12-20T09:00:00Z' } }
            : { items: words },
      ),
    ),
  )
  await router.push('/')
  const view = mount(App, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  const open = view.get('.notice-bar .preview')
  for (const selector of ['.plain', '.primary']) {
    await open.trigger('click')
    const dialog = view.get('dialog[aria-labelledby=notice-title]')
    expect(dialog.text()).toContain('全文')
    await dialog.get(selector).trigger('click')
    expect(dialog.attributes('open')).toBeUndefined()
  }
  await view.get('dialog[aria-labelledby=notice-title]').trigger('close')
  expect(view.find('.notice-bar').exists()).toBe(false)
  await view.get('[aria-label^=主题切换]').trigger('click')
  const panel = view.get('#panel')
  const buttons = panel.findAll('button')
  await panel.trigger('keydown', { key: 'Tab' })
  for (const b of buttons)
    vi.spyOn(b.element, 'getClientRects').mockReturnValue([new DOMRect()] as unknown as DOMRectList)
  buttons[0].element.focus()
  await panel.trigger('keydown', { key: 'Tab', shiftKey: true })
  expect(document.activeElement).toBe(buttons.at(-1)!.element)
  await panel.trigger('keydown', { key: 'Tab' })
  expect(document.activeElement).toBe(buttons[0].element)
  buttons[1].element.focus()
  for (const shiftKey of [false, true]) await panel.trigger('keydown', { key: 'Tab', shiftKey })
  expect(document.activeElement).toBe(buttons[1].element)
  await panel.trigger('keydown', { key: 'Escape' })
  expect(view.find('.more-words').exists()).toBe(false)
  expect(view.findAll('.words button').map((word) => word.text())).toEqual(words)
  const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
  await view.findAll('.words button')[12].trigger('click')
  expect(push).toHaveBeenCalledWith(
    expect.objectContaining({ query: expect.objectContaining({ keyword: '热词12' }) }),
  )
})
test('管理员切换身份前询问工作区，未授权用户可直接切换', async () => {
  const session = useSessionStore()
  session.localLogin = true
  session.user = { ...user, role: 'admin' }
  const canLeave = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  const router = createRouter({ history: createMemoryHistory(), routes: [portalRoute] })
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ count: 0 })),
  )
  const view = mount(AdminLayout, {
    global: {
      plugins: [router],
      stubs: { AdminWorkspace: { methods: { canLeave }, template: '<div/>' }, PortalNav: true },
    },
  })
  for (const expected of [false, true]) {
    await view.get('.login').trigger('click')
    await flushPromises()
    expect(session.login).toBe(expected)
  }
  session.user = user
  session.login = false
  await view.vm.$nextTick()
  await view.get('.login').trigger('click')
  await flushPromises()
  expect(session.login).toBe(true)
  expect(canLeave).toHaveBeenCalledTimes(2)
})
test('独立作者路由懒加载，切出门户不沿用门户布局', async () => {
  const { router } = await import('@/router')
  vi.stubGlobal('scrollTo', vi.fn())
  await router.push('/about')
  expect(router.currentRoute.value.name).toBe('author')
  const matched = router.currentRoute.value.matched
  expect(matched).toHaveLength(1)
  expect(matched[0].components!.default).toBe((await import('@/views/author/AuthorView.vue')).default)
})

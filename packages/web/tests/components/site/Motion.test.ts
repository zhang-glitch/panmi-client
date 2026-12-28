// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { expect, test, vi } from 'vitest'
import HomeWordmark from '@/views/portal/home/HomeWordmark.vue'
import HomeNoticeBar from '@/views/portal/home/HomeNoticeBar.vue'
import PortalHeader from '@/layouts/portal/components/PortalHeader.vue'
import { closeSiteDialog } from '@/modules/site/closeSiteDialog'
import { setupWeb, stubDialogs } from '../../setup'
import { notice } from '../../fixtures/site'
setupWeb()

test('触屏首屏只播一次，忽略触摸悬停和减少动态效果偏好，动画中断后可再触发', async () => {
  let motion = true
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(hover: none)' || motion }))
  const view = mount(HomeWordmark)
  await flushPromises()
  expect(view.classes()).toContain('flying')
  await view.get('.flight').trigger('animationend')
  await view.trigger('pointerenter', { pointerType: 'touch' })
  expect(view.classes()).not.toContain('flying')
  await view.trigger('pointerenter', { pointerType: 'mouse' })
  expect(view.classes()).toContain('flying')
  await view.get('.flight').trigger('animationcancel')
  motion = false
  await view.trigger('pointerenter', { pointerType: 'mouse' })
  expect(view.classes()).not.toContain('flying')
})

test('公告离场只等待自身关闭动画，重复关闭不能将 Esc 变成已确认', async () => {
  stubDialogs()
  const view = mount(HomeNoticeBar, {
    props: { notice: { ...notice, publishedAt: '2026-12-01T00:00:00Z' } },
  })
  await view.get('.preview').trigger('click')
  const dialog = view.get('dialog')
  const el = dialog.element as HTMLDialogElement
  let finish!: () => void
  const finished = new Promise<void>((resolve) => (finish = resolve))
  Object.defineProperty(el, 'getAnimations', {
    value: () => [{}, { animationName: 'panmi-dismiss', finished }],
  })
  await dialog.trigger('cancel')
  await dialog.get('.primary').trigger('click')
  await closeSiteDialog(el)
  expect(el.open).toBe(true)
  finish()
  await flushPromises()
  expect(el.open).toBe(false)
  await dialog.trigger('close')
  expect(view.emitted('dismiss')).toBeUndefined()
  el.showModal()
  const closing = closeSiteDialog(el)
  el.close()
  await closing
  expect(el.classList.contains('closing')).toBe(false)
})

test.each(['none', 'reduce', 'animate'])(
  '主题面板支持页面 Esc，退出期间不能拦截操作 %s',
  async (mode) => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: {} }],
    })
    await router.push('/')
    vi.stubGlobal('matchMedia', () => ({ matches: mode === 'reduce' }))
    const view = mount(PortalHeader, {
      attachTo: document.body,
      global: { plugins: [router], stubs: { transition: false, PortalNav: true } },
    })
    await view.get('[aria-label^=主题切换]').trigger('click')
    const panel = view.get('#panel').element
    const animate = vi.fn(() => ({ finished: Promise.resolve() }))
    if (mode !== 'none') Object.defineProperty(panel, 'animate', { value: animate })
    const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    escape.preventDefault()
    document.dispatchEvent(escape)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
    await flushPromises()
    expect(view.find('#panel').exists()).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(animate).toHaveBeenCalledTimes(mode === 'animate' ? 1 : 0)
    expect(view.find('#panel').exists()).toBe(false)
  },
)

// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import BrandLoading from '@/components/BrandLoading.vue'
import { setupWeb } from '../setup'

setupWeb()

test('首屏加载扣除内容上方与底部导航，转为翻页时停止监听', async () => {
  const nav = document.createElement('nav')
  nav.id = 'bottom'
  Object.defineProperty(nav, 'offsetHeight', { value: 67 })
  document.body.append(nav)
  try {
    const view = mount(BrandLoading, { props: { fill: true } })
    const root = view.element as HTMLElement
    const offset = () => root.style.getPropertyValue('--loading-offset')
    expect(offset()).toBe('67px')
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 120, 375, 80))
    window.dispatchEvent(new Event('resize'))
    expect(offset()).toBe('187px')
    await view.setProps({ fill: false, compact: true, iconOnly: true })
    window.dispatchEvent(new Event('resize'))
    expect(offset()).toBe('')
    expect(view.get('.sr-only').text()).toBe('加载中…')
  } finally {
    nav.remove()
  }
})

test('弹窗里的等待提示保持局部尺寸', () => {
  const dialog = document.createElement('dialog')
  document.body.append(dialog)
  try {
    const view = mount(BrandLoading, { attachTo: dialog, props: { fill: true } })
    expect(view.attributes('style')).toBeUndefined()
  } finally {
    dialog.remove()
  }
})

test('没有 ResizeObserver 时仍响应窗口变化', () => {
  vi.stubGlobal('ResizeObserver', undefined)
  const view = mount(BrandLoading, { props: { fill: true } })
  const root = view.element as HTMLElement
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 90, 375, 80))
  window.dispatchEvent(new Event('resize'))
  expect(root.style.getPropertyValue('--loading-offset')).toBe('90px')
})

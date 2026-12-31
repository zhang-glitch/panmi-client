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

test('高度变化合并到下一帧，离开列表后取消待处理的测量', async () => {
  let resized!: () => void
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        resized = cb
      }
      observe() {}
      disconnect() {}
    },
  )
  const schedule = vi
    .fn<(cb: FrameRequestCallback) => number>()
    .mockReturnValueOnce(1)
    .mockReturnValue(2)
  const cancel = vi.fn()
  vi.stubGlobal('requestAnimationFrame', schedule)
  vi.stubGlobal('cancelAnimationFrame', cancel)
  const view = mount(BrandLoading, { props: { fill: true } })
  const root = view.element as HTMLElement
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 375, 80))
  resized()
  resized()
  expect(root.style.getPropertyValue('--loading-offset')).toBe('0px')
  expect(cancel).toHaveBeenCalledWith(1)
  schedule.mock.calls[1][0](0)
  expect(root.style.getPropertyValue('--loading-offset')).toBe('100px')
  resized()
  await view.setProps({ fill: false })
  expect(cancel).toHaveBeenLastCalledWith(2)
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

test('工具库可视窗口中线不再叠加筛选高度，短屏和底部导航保留可用空间', async () => {
  const viewport = Object.assign(new EventTarget(), { height: 920 })
  vi.stubGlobal('visualViewport', viewport)
  const view = mount(BrandLoading, { props: { fill: true } })
  const root = view.element as HTMLElement
  const bounds = vi
    .spyOn(root, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(258, 332, 1046, 588))
  const inset = () => root.style.getPropertyValue('--loading-inset')
  viewport.dispatchEvent(new Event('resize'))
  expect(inset()).toBe('332px')
  viewport.height = 620
  viewport.dispatchEvent(new Event('resize'))
  expect(inset()).toBe('96px')
  bounds.mockReturnValue(new DOMRect(258, 500, 1046, 120))
  viewport.dispatchEvent(new Event('resize'))
  expect(inset()).toBe('0px')
  await view.setProps({ fill: false })
  expect(inset()).toBe('')
})

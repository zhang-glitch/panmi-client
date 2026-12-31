// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { expect, test, vi } from 'vitest'
import VirtualList from '@/modules/records/VirtualList.vue'
import PageTail from '@/modules/records/PageTail.vue'
import { useVirtualLayout } from '@/modules/records/useVirtualLayout'
import { useAutoPage } from '@/modules/records/useAutoPage'
import { mountLogic, setupWeb } from '../setup'

setupWeb()

function observers() {
  let intersect!: (entries: Partial<IntersectionObserverEntry>[]) => void
  const observe = vi.fn(),
    unobserve = vi.fn(),
    disconnect = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof intersect) {
        intersect = callback
      }
      observe = observe
      unobserve = unobserve
      disconnect = disconnect
    },
  )
  return {
    observe,
    unobserve,
    disconnect,
    notify: (target: Element) => intersect([{ target, isIntersecting: true }]),
  }
}

const items = Array.from({ length: 64 }, (_, i) => ({ id: String(i) }))
test('离屏块保留实测高度，焦点和展开项不回收，跳滚可先于观察器还原', async () => {
  const io = observers()
  vi.useFakeTimers()
  vi.stubGlobal('scrollY', 0)
  const view = mount(VirtualList, {
    attachTo: document.body,
    props: { items },
    slots: { default: '<button>操作</button><details></details>' },
  })
  await nextTick()
  const blocks = view.findAll('.virtual-block')
  expect(io.observe).toHaveBeenCalledTimes(4)
  const positions = [-3000, -2000, 3000, 4000]
  const size = [0, 100, 100, 100]
  const measurements = blocks.map(({ element }, i) =>
    vi
      .spyOn(element, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, positions[i], 200, size[i])),
  )
  const [first, second, third, last] = blocks
  const notify = async (i: number) => {
    io.notify(blocks[i].element)
    await nextTick()
  }
  await notify(0)
  expect(first.find('button').exists()).toBe(true)
  second.get('button').element.focus()
  await notify(1)
  expect(second.find('button').exists()).toBe(true)
  second.get('button').element.blur()
  second.get('details').element.open = true
  await notify(1)
  expect(second.find('details').exists()).toBe(true)
  second.get('details').element.open = false
  await notify(1)
  await notify(1)
  await notify(2)
  expect(second.element.getAttribute('style')).toContain('100px')
  expect(third.find('button').exists()).toBe(false)
  positions[2] = 20
  await vi.advanceTimersByTimeAsync(20)
  expect(third.find('button').exists()).toBe(true)
  positions[1] = 0
  vi.stubGlobal('scrollY', 10)
  window.dispatchEvent(new Event('scroll'))
  await nextTick()
  expect(second.find('button').exists()).toBe(false)
  vi.stubGlobal('scrollY', 900)
  window.dispatchEvent(new Event('scroll'))
  await nextTick()
  expect(second.find('button').exists()).toBe(true)
  await notify(3)
  positions[3] = 500
  await notify(3)
  expect(last.find('button').exists()).toBe(true)
  const calls = measurements[3].mock.calls.length
  view.element.remove()
  await notify(3)
  vi.stubGlobal('scrollY', 1800)
  window.dispatchEvent(new Event('scroll'))
  expect(measurements[3]).toHaveBeenCalledTimes(calls)
  view.unmount()
  expect(io.disconnect).toHaveBeenCalledOnce()
  expect(io.unobserve).toHaveBeenCalledTimes(4)
})

test('仅列宽变化且有占位时重测，按原可视锚点补偿滚动', async () => {
  observers()
  vi.useFakeTimers()
  let resize!: () => void
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(fn: () => void) {
        resize = fn
      }
      observe() {}
      disconnect = disconnect
    },
  )
  const scrollBy = vi.fn()
  vi.stubGlobal('scrollBy', scrollBy)
  const root = ref<HTMLElement | null>(null)
  const { state } = mountLogic(() => useVirtualLayout(root, () => true))
  const el = document.createElement('div')
  const anchor = document.createElement('article')
  el.append(anchor)
  let top = -200,
    width = 100
  Object.defineProperty(el, 'clientWidth', { get: () => width })
  vi.spyOn(anchor, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, top, width, 100))
  root.value = el
  await nextTick()
  await vi.advanceTimersByTimeAsync(20)
  resize()
  document.body.append(el)
  resize()
  width = 0
  resize()
  width = 200
  resize()
  expect(state.value).toBe(0)
  anchor.dataset.compact = ''
  width = 300
  resize()
  await nextTick()
  expect(state.value).toBe(1)
  top = 10
  width = 400
  resize()
  top++
  await nextTick()
  expect(scrollBy).not.toHaveBeenCalled()
  width = 500
  resize()
  top += 42
  await nextTick()
  expect(scrollBy).toHaveBeenCalledWith({ top: 42, behavior: 'instant' })
  root.value = null
  await nextTick()
  expect(disconnect).toHaveBeenCalledOnce()
  el.remove()
})

test('自动分页暂停或卸载后忽略排队的触底通知', async () => {
  const io = observers()
  const button = ref<HTMLButtonElement>()
  const paused = ref(false)
  const more = vi.fn()
  const { unmount } = mountLogic(() => useAutoPage(button, more, () => paused.value))
  const el = document.createElement('button')
  button.value = el
  await nextTick()
  io.notify(el)
  paused.value = true
  io.notify(el)
  unmount()
  io.notify(el)
  expect(more).toHaveBeenCalledOnce()
})

test('弹窗使用自己的滚动边界，暂停、加载、失败和末页都停止观察', async () => {
  const io = observers()
  const dialog = document.createElement('dialog')
  document.body.append(dialog)
  vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 60, 320, 300))
  const view = mount(PageTail, {
    attachTo: dialog,
    props: { cursor: 'next', error: '', loading: false, paused: true },
  })
  expect(io.observe).not.toHaveBeenCalled()
  await view.setProps({ paused: false })
  const target = view.get('.page-trigger').element
  expect(io.observe).toHaveBeenCalledWith(target)
  const rect = vi.spyOn(target, 'getBoundingClientRect')
  for (const y of [20, 601, 600]) {
    rect.mockReturnValue(new DOMRect(0, y, 320, 1))
    io.notify(target)
  }
  expect(view.emitted('next')).toHaveLength(1)
  await view.setProps({ loading: true })
  expect(view.text()).toContain('加载中')
  io.notify(target)
  expect(view.emitted('next')).toHaveLength(1)
  await view.setProps({ loading: false, error: '请求失败' })
  expect(view.find('.page-trigger').exists()).toBe(false)
  await view.get('button').trigger('click')
  expect(view.emitted('next')).toHaveLength(2)
  await view.setProps({ error: '', cursor: '' })
  expect(view.text()).toBe('没有更多了')
  expect(io.observe).toHaveBeenCalledOnce()
  dialog.remove()
})

test('浏览器不支持 ResizeObserver 时虚拟布局仍能初始化', () => {
  vi.stubGlobal('ResizeObserver', undefined)
  const { state } = mountLogic(() => useVirtualLayout(ref(null), () => true))
  expect(state.value).toBe(0)
})

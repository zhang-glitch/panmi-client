// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { expect, test, vi } from 'vitest'
import { setupWeb } from '../../setup'
import { resource } from '../../fixtures/portal'
import SearchResultPage from '@/views/portal/search/components/SearchResultPage.vue'

setupWeb()

function page(long = true) {
  return mount(SearchResultPage, {
    attachTo: document.body,
    props: { items: [resource], highlight: null, long, viewed: new Set<string>() },
  })
}

test('短列表或没有可见性观察能力时保留完整卡片', async () => {
  vi.stubGlobal('IntersectionObserver', undefined)
  const view = page(false)
  await nextTick()
  await view.setProps({ long: true })
  expect(view.get('h3').text()).toBe(resource.title)
})

test('保留离屏页实测高度、标题和操作，重新进入时还原键盘焦点', async () => {
  const disconnect = vi.fn()
  let intersect!: (
    entries: { isIntersecting: boolean; boundingClientRect: { height: number } }[],
  ) => void
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(fn: typeof intersect) {
        intersect = fn
      }
      observe() {}
      disconnect = disconnect
    },
  )
  const view = page()
  const move = async (isIntersecting: boolean, height = 1688.5) => {
    intersect([{ isIntersecting, boundingClientRect: { height } }])
    await nextTick()
    await nextTick()
  }
  await nextTick()
  await move(true)
  await move(false, 0)
  // 排队通知到达时，页面已反向滑回视口。以当前实测坐标为准。
  vi.spyOn(view.element, 'getBoundingClientRect').mockReturnValueOnce(new DOMRect(0, 10, 320, 500))
  await move(false)
  expect(view.find('.meta').exists()).toBe(true)
  const title = view.get<HTMLAnchorElement>('.result-title')
  title.element.focus()
  await move(false)
  expect(view.find('.meta').exists()).toBe(true)
  title.element.blur()
  await move(false)
  expect(view.find('.meta').exists()).toBe(false)
  expect(view.element.getAttribute('style')).toContain('1688.5px')
  const placeholder = view.get<HTMLAnchorElement>('.result-title')
  expect(placeholder.text()).toBe(resource.title)
  await placeholder.trigger('click')
  expect(view.emitted('details')).toEqual([[resource.id]])
  placeholder.element.focus()
  await move(true)
  expect(document.activeElement).toBe(view.get('.result-title').element)
  expect(view.find('.meta').exists()).toBe(true)
  view.get<HTMLAnchorElement>('.result-title').element.blur()
  await move(false)
  await move(true)
  expect(document.activeElement).toBe(document.body)
  await move(false)
  await view.setProps({ items: [{ ...resource, title: '新标题' }] })
  expect(view.get('h3').text()).toBe('新标题')
  expect(disconnect).toHaveBeenCalledOnce()
  view.unmount()
  await move(false)
  expect(disconnect).toHaveBeenCalledTimes(2)
})

test('横竖屏换行后还焦，越过底栏或吸顶工具栏才滚动，已离开的页面不抢焦点', async () => {
  let move!: (entries: { isIntersecting: boolean; boundingClientRect: { height: number } }[]) => void
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(fn: typeof move) {
        move = fn
      }
      observe() {}
      disconnect() {}
    },
  )
  const toolbar = document.createElement('div')
  toolbar.className = 'search-toolbar'
  document.body.append(toolbar)
  toolbar.getBoundingClientRect = () => new DOMRect(0, 0, 320, 140)
  const view = page()
  await nextTick()
  const scroll = vi.fn()
  const anchor = HTMLAnchorElement.prototype
  const original = Object.getOwnPropertyDescriptor(anchor, 'scrollIntoView')
  Object.defineProperty(anchor, 'scrollIntoView', { configurable: true, value: scroll })
  const bounds = vi.spyOn(anchor, 'getBoundingClientRect')
  const enter = (isIntersecting: boolean) =>
    move([{ isIntersecting, boundingClientRect: { height: 700 } }])
  try {
    for (const top of [130, 250, innerHeight - 90, -1]) {
      enter(false)
      await nextTick()
      view.get<HTMLAnchorElement>('.result-title').element.focus()
      bounds.mockReturnValue(new DOMRect(0, top, 200, 48))
      enter(true)
      if (top === -1) view.unmount()
      await nextTick()
      await nextTick()
      if (top !== -1) view.get<HTMLAnchorElement>('.result-title').element.blur()
    }
    expect(scroll).toHaveBeenCalledTimes(2)
    expect(scroll).toHaveBeenCalledWith({ block: 'center' })
  } finally {
    if (original) Object.defineProperty(anchor, 'scrollIntoView', original)
    else Reflect.deleteProperty(anchor, 'scrollIntoView')
    toolbar.remove()
  }
})

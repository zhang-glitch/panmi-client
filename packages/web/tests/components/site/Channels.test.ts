// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import QrRail from '@/layouts/portal/components/QrRail.vue'
import { setupWeb } from '../../setup'
import { useSiteStore } from '@/stores/site'
import { config } from '../../fixtures/portal'
import { qrRows, publicCodes } from '../../fixtures/site'
import { mockHttp, pendingResponse } from '../../mocks/http'
setupWeb()
const codes = publicCodes(qrRows(20))
test('仅最新配置生效，零项隐藏，顺序来自公开配置', async () => {
  const site = useSiteStore()
  const { fetchMock, reply } = mockHttp()
  const first = pendingResponse(),
    second = pendingResponse()
  fetchMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
  const old = site.load(),
    oldError = site.load()
  reply({ ...config, site: { ...config.site, qrCodes: [] } })
  await site.load()
  expect(site.codes).toHaveLength(0)
  reply({ ...config, site: { ...config.site, qrCodes: codes.slice().reverse() } })
  await site.load()
  first.reply(config)
  second.reply({}, 500)
  await Promise.all([old, oldError])
  expect(site.codes[0].id).toBe('q0')
  expect(site.failed).toBe(false)
})
test('超过两项连续滚动，按需加载并保留已看图片，更新配置时重置', async () => {
  let intersect!: (entries: { target: Element; intersectionRatio: number }[]) => void
  const disconnect = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: typeof intersect) {
        intersect = cb
      }
      observe() {}
      disconnect = disconnect
    },
  )
  const view = mount(QrRail, { props: { codes } })
  const list = view.get('.codes')
  expect(view.find('button').exists()).toBe(false)
  expect(list.attributes('tabindex')).toBe('0')
  expect(view.findAll('figure')).toHaveLength(20)
  expect(view.findAll('img')).toHaveLength(2)
  await view.vm.$nextTick()
  const children = list.element.querySelectorAll('figure')
  intersect([
    { target: children[0], intersectionRatio: 0 },
    { target: children[2], intersectionRatio: 1 },
    { target: children[19], intersectionRatio: 1 },
  ])
  await view.vm.$nextTick()
  expect(list.classes()).toContain('before')
  expect(list.classes()).not.toContain('after')
  expect(view.findAll('img').map((el) => el.attributes('alt'))).toEqual([
    '盘觅公众号',
    '盘觅小程序',
    '盘觅社区',
    '入口 20',
  ])
  const el = list.element
  Object.defineProperties(el, { clientWidth: { value: 300 }, scrollWidth: { value: 600 } })
  const wheel = (deltaY: number, deltaMode = 0, ctrlKey = false) =>
    el.dispatchEvent(new WheelEvent('wheel', { deltaY, deltaMode, ctrlKey, cancelable: true }))
  expect(wheel(-1)).toBe(true)
  expect(wheel(1, 0, true)).toBe(true)
  expect(wheel(50)).toBe(false)
  expect(el.scrollLeft).toBe(50)
  wheel(-1, 1)
  expect(el.scrollLeft).toBe(34)
  wheel(1, 2)
  expect(wheel(1)).toBe(true)
  await view.setProps({ codes: codes.slice(0, 2) })
  expect(el.scrollLeft).toBe(0)
  expect(list.attributes('tabindex')).toBeUndefined()
  expect(disconnect).toHaveBeenCalledTimes(1)
})
test('不超过两项直接展示，图片可单独重试', async () => {
  const view = mount(QrRail, { props: { codes: codes.slice(0, 2) } })
  expect(view.find('button').exists()).toBe(false)
  await view.get('img').trigger('error')
  expect(view.get('img').attributes('alt')).toBe('盘觅小程序')
  await view.get('.retry-note button').trigger('click')
  expect(view.get('img').attributes('alt')).toBe('盘觅公众号')
  await view.setProps({ codes: codes.slice(0, 1) })
  expect(view.findAll('img')).toHaveLength(1)
  expect(view.find('button').exists()).toBe(false)
  await view.get('img').trigger('error')
  await view.setProps({ codes: [{ ...codes[0], imageUrl: '/new.png' }] })
  expect(view.get('img').attributes('src')).toBe('/new.png')
})

// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { expect, test, vi } from 'vitest'
import { setupWeb } from '../../setup'
import { publicCodes, qrRows } from '../../fixtures/site'
import { config } from '../../fixtures/portal'
import { useSiteStore } from '@/stores/site'
import PortalLayout from '@/layouts/portal/PortalLayout.vue'
import QrRail from '@/layouts/portal/components/QrRail.vue'
import { hasImageDetail } from '@/modules/site/hasImageDetail'

setupWeb()
function raster() {
  const data = new Uint8ClampedArray(40000)
  const getImageData = vi.fn(() => ({ data }))
  const ctx = { fillRect: vi.fn(), drawImage: vi.fn(), getImageData }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  )
  return { data, getImageData }
}
test('逐行检查纹理，行边界不算反差，跨域受限或无画布时保留图片', () => {
  const img = new Image()
  const { data, getImageData } = raster()
  for (let y = 0; y < 100; y += 2) data.fill(255, y * 400, y * 400 + 400)
  data[4] = 0
  expect(hasImageDetail(img)).toBe(false)
  // 单行最多 99 条横向边缘，第二行再加入一条后才达到 1%。
  for (let i = 0; i < 400; i += 8) data[i + 1] = 0
  expect(hasImageDetail(img)).toBe(false)
  data[402] = 255
  expect(hasImageDetail(img)).toBe(true)
  getImageData.mockImplementationOnce(() => {
    throw new DOMException('跨域')
  })
  expect(hasImageDetail(img)).toBe(true)
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null)
  expect(hasImageDetail(img)).toBe(true)
})

async function portal(count: number) {
  const site = useSiteStore()
  site.config = { ...config, site: { ...config.site, qrCodes: publicCodes(qrRows(count)) } }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: { template: '<div />' } },
      { path: '/tools', name: 'tools', component: { template: '<div />' } },
    ],
  })
  await router.push('/')
  const view = mount(PortalLayout, {
    global: {
      plugins: [router],
      stubs: {
        PortalHeader: true,
        PortalNav: true,
        PortalFooter: { template: '<footer><slot/></footer>' },
      },
    },
  })
  return { router, view }
}

test('首页只记录加载状态，工具库过滤空图和失败项，重复通知不会再读取像素', async () => {
  const { getImageData, data } = raster()
  const { view, router } = await portal(2)
  const [blank, valid] = view.findAll('img')
  for (const img of [blank, valid]) {
    Object.defineProperties(img.element, { complete: { value: true }, naturalWidth: { value: 200 } })
    await img.trigger('load')
  }
  expect(getImageData).not.toHaveBeenCalled()
  getImageData.mockReturnValueOnce({ data: data.slice() })
  for (let i = 0; i < 800; i += 8) data[i] = 255
  await router.push('/tools')
  expect(view.findAll('img')).toHaveLength(1)
  expect(view.get('img').element).toBe(valid.element)
  await valid.trigger('load')
  expect(getImageData).toHaveBeenCalledTimes(2)
  await view.get('figure').trigger('load')
  const loadedImages = view.getComponent(QrRail).vm.loadedImages
  await router.push('/')
  expect(view.findAll('img')).toHaveLength(2)
  view.unmount()
  expect(loadedImages()).toEqual([])
})

test('最后一个二维码加载失败后归还正文宽度，无侧栏时可切回工具库', async () => {
  const { router, view } = await portal(1)
  await router.push('/tools')
  const img = view.get('img')
  Object.defineProperties(img.element, { complete: { value: true }, naturalWidth: { value: 0 } })
  await img.trigger('error')
  expect(view.get('main').classes()).not.toContain('with-codes')
  expect(view.findComponent(QrRail).exists()).toBe(false)
  view.unmount()
  const empty = await portal(0)
  await empty.router.push('/tools')
  expect(empty.view.findComponent(QrRail).exists()).toBe(false)
})

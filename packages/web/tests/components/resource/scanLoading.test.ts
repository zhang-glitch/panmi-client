// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, test, vi } from 'vitest'
import ResourceAccess from '@/views/portal/resource/components/ResourceAccess.vue'
import { setupWeb, stubDialogs } from '../../setup'
import { stubScan } from '../../mocks/scan'

setupWeb()
const props = {
  resourceId: 'a',
  driveType: 'quark',
  drive: '夸克网盘',
  title: '星空摄影指南',
  link: { url: 'https://example.test/file' },
  status: 'none' as const,
}

test('点击即打开模态框，等待脚本时可复制或关闭，取消后不会再弹出', async () => {
  stubDialogs()
  const { worker } = stubScan()
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  const view = mount(ResourceAccess, { props })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await view.get('.scan-save').trigger('click')
  const dialog = view.get('dialog.save-qr[open]')
  expect(dialog.text()).toContain('正在生成')
  await dialog.get('.copy-link').trigger('click')
  expect(writeText).toHaveBeenCalledWith(props.link.url)
  await dialog.get('.plain').trigger('click')
  await dialog.trigger('close')
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(worker.onmessage).toBeNull()
  expect(worker.onerror).toBeNull()
  expect(vi.getTimerCount()).toBe(0)
  expect(view.find('.save-qr').exists()).toBe(false)
})

test('超时后在原位置重试，只绘制一次并清理定时器', async () => {
  stubDialogs()
  const { worker, paint } = stubScan()
  const view = mount(ResourceAccess, { props })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await view.get('.scan-save').trigger('click')
  const dialog = view.get('.save-qr')
  const size = dialog.attributes('style')
  vi.advanceTimersByTime(8000)
  await flushPromises()
  expect(dialog.get('[role=alert]').text()).toContain('超时')
  expect(worker.onmessage).toBeNull()
  expect(dialog.attributes('style')).toBe(size)
  await dialog.get('.scan-placeholder .primary').trigger('click')
  expect(dialog.text()).toContain('正在生成')
  expect(worker.postMessage).toHaveBeenCalledTimes(2)
  const data = { pixels: 1 }
  worker.onmessage({ data })
  await flushPromises()
  expect(vi.getTimerCount()).toBe(0)
  expect(paint).toHaveBeenCalledExactlyOnceWith(data, 0, 0)
  expect(dialog.attributes('style')).toBe(size)
  expect(dialog.find('.scan-placeholder').exists()).toBe(false)
  expect(worker.terminate).toHaveBeenCalledTimes(2)
})

test('开启位置的第二击不关闭弹窗，立即点击其他位置仍可退出', async () => {
  stubDialogs()
  stubScan()
  const view = mount(ResourceAccess, { props })
  await view.get('.scan-save').trigger('click', { detail: 1, clientX: 345, clientY: 200 })
  const dialog = view.get('dialog.save-qr')
  await dialog.trigger('click', { detail: 2, clientX: 346, clientY: 200 })
  expect(dialog.element.hasAttribute('open')).toBe(true)
  await dialog.trigger('click', { detail: 1, clientX: 20, clientY: 20 })
  expect(dialog.element.hasAttribute('open')).toBe(false)
})

test('首帧前关闭弹窗不启动编码，卸载时取消待执行的帧', async () => {
  stubDialogs()
  const { worker } = stubScan()
  let run!: FrameRequestCallback
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    run = cb
    return 42
  })
  const view = mount(ResourceAccess, { props })
  await view.get('.scan-save').trigger('click')
  const dialog = view.get('dialog.save-qr[open]')
  await dialog.get('.plain').trigger('click')
  run(0)
  expect(worker.postMessage).not.toHaveBeenCalled()
  await dialog.trigger('close')
  expect(cancelAnimationFrame).toHaveBeenCalledWith(42)
})

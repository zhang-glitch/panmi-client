import { afterEach, expect, it, vi } from 'vitest'
import { readScene, view } from '../src/scan/state'
import { scanFlow } from '../src/scan/flow'
import { login, send } from '../src/api/scan'
import { apiBase } from '../src/config'
const scene = 'a'.repeat(32)
afterEach(() => {
  vi.unstubAllGlobals()
  vi.doUnmock('../src/config')
})
it('解码后只接受完整场景号，无配置和无效入口均禁止授权', async () => {
  expect(readScene('%61' + scene.slice(1))).toBe(scene)
  expect(readScene('%')).toBe('')
  expect(readScene()).toBe('')
  expect(apiBase).toBe('')
  const render = vi.fn()
  const flow = scanFlow(scene, false, { login, send }, render)
  await flow.decide('confirm')
  expect(render).toHaveBeenCalledExactlyOnceWith(view('unconfigured'))
})
it.each(['confirm', 'cancel'] as const)(
  '原生页面手动 %s，互斥提交，失败后重新换取 code',
  async (action) => {
    vi.resetModules()
    vi.doMock('../src/config', () => ({ apiBase: 'https://example.test/api', local: null, preview: action === 'confirm' ? { pair: 'paired' } : null }))
    const app = vi.fn()
    const page = vi.fn()
    const request = vi.fn<typeof wx.request>(() => ({ abort: vi.fn() }))
    const authorize = vi.fn<typeof wx.login>()
    vi.stubGlobal('App', app)
    vi.stubGlobal('Page', page)
    const switchTab = vi.fn()
    vi.stubGlobal('wx', { login: authorize, request, switchTab })
    await import('../src/app')
    await import('../src/pages/scan/index')
    expect(app).toHaveBeenCalledOnce()
    const instance = Object.assign(page.mock.calls[0][0], { setData: vi.fn() })
    instance.onLoad({})
    expect(switchTab).toHaveBeenCalledWith({ url: '/basic/search/index' })
    expect(instance.setData).toHaveBeenLastCalledWith(view('invalid'))
    instance.onUnload()
    instance.onLoad({ scene })
    expect(switchTab).toHaveBeenCalledOnce()
    expect(instance.setData).toHaveBeenLastCalledWith(view('pending'))
    expect(authorize).not.toHaveBeenCalled()
    for (const code of ['first', 'second']) {
      const pending = instance[action]()
      await instance.cancel()
      expect(instance.setData).toHaveBeenLastCalledWith(view('busy'))
      authorize.mock.lastCall![0].success({ code })
      await pending
      const op = request.mock.lastCall![0]
      expect(op).toMatchObject({
        url: 'https://example.test/api/auth/miniprogram',
        method: 'POST',
        header: action === 'confirm' ? { 'X-Panmi-Pair': 'paired' } : {},
        data: { scene, code, action },
      })
      if (code === 'first') {
        op.fail()
        expect(instance.setData).toHaveBeenLastCalledWith(view('failed'))
      } else op.success({ statusCode: 200, data: { ok: true } })
    }
    expect(instance.setData).toHaveBeenLastCalledWith(
      view(action === 'confirm' ? 'confirmed' : 'cancelled'),
    )
    await instance.confirm()
    expect(authorize).toHaveBeenCalledTimes(2)
    expect(request).toHaveBeenCalledTimes(2)
    instance.onUnload()
  },
)
it.each([
  [401, 'SCENE_INVALID', 'expired'],
  [409, 'STATE_CHANGED', 'duplicate'],
  [403, 'USER_BANNED', 'denied'],
  [403, 'FORBIDDEN', 'denied'],
  [503, 'UNKNOWN', 'failed'],
  [200, null, 'failed'],
] as const)('识别 %s %s', (statusCode, code, outcome) => {
  vi.stubGlobal('wx', {
    request: (op: Parameters<typeof wx.request>[0]) =>
      op.success({ statusCode, data: code ? { code } : null }),
  })
  const finish = vi.fn()
  send({ scene, code: 'fresh', action: 'cancel' }, finish)
  expect(finish).toHaveBeenCalledWith(outcome)
})
it('卸载后忽略授权结果和请求回调，主动取消在途请求', async () => {
  const authorize = vi.fn<typeof wx.login>()
  const abort = vi.fn()
  const request = vi.fn<typeof wx.request>(() => ({ abort }))
  vi.stubGlobal('wx', { login: authorize, request })
  const render = vi.fn()
  const start = () => scanFlow(scene, true, { login, send }, render)
  const flow = start()
  let pending = flow.decide('confirm')
  authorize.mock.lastCall![0].success({})
  await pending
  expect(render).toHaveBeenLastCalledWith(view('failed'))
  pending = flow.decide('confirm')
  flow.dispose()
  authorize.mock.lastCall![0].fail()
  await pending
  await flow.decide('confirm')
  expect(render).toHaveBeenLastCalledWith(view('busy'))
  const next = start()
  pending = next.decide('confirm')
  next.dispose()
  authorize.mock.lastCall![0].success({ code: 'old' })
  await pending
  expect(request).not.toHaveBeenCalled()
  const last = start()
  pending = last.decide('confirm')
  authorize.mock.lastCall![0].success({ code: 'fresh' })
  await pending
  last.dispose()
  expect(abort).toHaveBeenCalledOnce()
  request.mock.lastCall![0].fail()
  expect(render).toHaveBeenLastCalledWith(view('busy'))
})

// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useLoginScene } from '@/modules/auth/useLoginScene'
import { useSessionStore } from '@/stores/session'
import { mountLogic, setupWeb } from '../../../setup'
import { user } from '../../../fixtures/portal'
import { mockHttp, pendingResponse } from '../../../mocks/http'

setupWeb()
beforeEach(() => {
  vi.useFakeTimers()
  useSessionStore().login = true
})
function scene(ms = 60000) {
  return {
    scene: 'pair',
    qrUrl: '/code.png',
    expiresAt: new Date(Date.now() + ms).toISOString(),
    pollAfterMs: 10,
  }
}

test('等待确认时串行轮询，确认后读取会话并停止', async () => {
  const { reply, fetchMock, request } = mockHttp()
  reply(scene())
  reply({ status: 'waiting' })
  reply({ status: 'confirmed' })
  reply(user)
  const { state } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(999)
  expect(state.qr.value).toBe('/code.png')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(10001)
  expect(request(1)).toMatchObject({ path: '/api/auth/status', method: 'POST', body: { scene: 'pair' } })
  expect(useSessionStore().login).toBe(false)
  expect(useSessionStore().user).toEqual(user)
  expect(fetchMock).toHaveBeenCalledTimes(4)
})

test('轮询限流未给重试头时沿用原二维码的过期时间', async () => {
  const { reply, fetchMock } = mockHttp()
  reply(scene(4000))
  reply({}, 429)
  const { state } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(61000)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.error.value).toBe('二维码已过期')
})

test('扫码限流保留原二维码，确认后仅重试身份查询', async () => {
  const { reply, fetchMock, request } = mockHttp()
  reply(scene())
  const limited = () => Response.json({}, { status: 429, headers: { 'Retry-After': '2' } })
  fetchMock.mockResolvedValueOnce(limited())
  reply({ status: 'confirmed' })
  fetchMock.mockResolvedValueOnce(limited())
  reply(user)
  const { state } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(2000)
  expect(state.paused.value).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(3000)
  expect(fetchMock.mock.calls.map((_, i) => request(i).path)).toEqual([
    '/api/auth/qrcode',
    '/api/auth/status',
    '/api/auth/status',
    '/api/me',
    '/api/me',
  ])
  expect(useSessionStore().user).toEqual(user)
})

test.each([
  ['expired', '二维码已过期'],
  ['cancelled', '已取消登录'],
  ['confirmed', '登录状态未能恢复'],
])('终态 %s 后不再轮询', async (status, message) => {
  const { reply, fetchMock } = mockHttp()
  reply(scene())
  reply({ status })
  reply({}, 401)
  const { state } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(5000)
  expect(state.error.value).toBe(message)
  expect(useSessionStore().login).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(status === 'confirmed' ? 3 : 2)
})

test.each([-1, 300])('本地有效期 %i 毫秒，过期不发送状态请求', async (ms) => {
  const { reply, fetchMock } = mockHttp()
  reply(scene(ms))
  const { state } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(2000)
  expect(state.error.value).toBe('二维码已过期')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test.each([200, 503])('轮询失败后可换码，关闭时取消尚未返回的轮询 (%i)', async (httpStatus) => {
  const { reply, fetchMock, request } = mockHttp()
  reply(scene())
  reply({ message: '暂时不可用' }, 503)
  reply({}, 401)
  const { state, unmount } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(1000)
  expect(state.error.value).toBe('暂时不可用')
  reply(scene())
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  state.retry()
  await vi.advanceTimersByTimeAsync(5000)
  expect(state.error.value).toBe('')
  expect(fetchMock).toHaveBeenCalledTimes(5)
  unmount()
  expect(request(4).signal?.aborted).toBe(true)
  slow.reply({ status: 'confirmed' }, httpStatus)
  await flushPromises()
  expect(state.error.value).toBe('')
  expect(fetchMock).toHaveBeenCalledTimes(5)
})

test.each([200, 503])('换码后忽略旧二维码的延迟响应 (%i)', async (httpStatus) => {
  const { fetchMock, reply } = mockHttp()
  const old = pendingResponse()
  fetchMock.mockReturnValueOnce(old.promise)
  const { state } = mountLogic(useLoginScene)
  reply({ ...scene(), qrUrl: '/new.png' })
  state.retry()
  await flushPromises()
  old.reply(scene(), httpStatus)
  await flushPromises()
  expect(state.error.value).toBe('')
  expect(state.qr.value).toBe('/new.png')
})

test('旧弹窗等待会话时关闭，响应不能关闭新弹窗', async () => {
  const { reply, fetchMock } = mockHttp()
  reply(scene())
  reply({ status: 'confirmed' })
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const { unmount } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(1000)
  unmount()
  slow.reply(user)
  await flushPromises()
  expect(useSessionStore().retryPaused).toBe(true)
  expect(useSessionStore().login).toBe(true)
  expect(useSessionStore().user).toBeUndefined()
})

test('轮询断线，先查已落地的会话，不重新申请二维码', async () => {
  const { reply, fetchMock, request } = mockHttp()
  reply(scene())
  fetchMock.mockRejectedValueOnce(new TypeError('断线'))
  reply(user)
  mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(9000)
  expect(request(2).path).toBe('/api/me')
  expect(useSessionStore().login).toBe(false)
  expect(fetchMock).toHaveBeenCalledTimes(3)
})
test('浏览器配对失败直接提示换码', async () => {
  const { reply, fetchMock } = mockHttp()
  reply(scene())
  reply({ code: 'SCENE_INVALID', message: '配对已失效' }, 401)
  const { state } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(5000)
  expect(state.error.value).toBe('配对已失效')
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test('轮询没有返回也按原期限中止，迟到的确认不触发身份请求', async () => {
  const { reply, fetchMock, request } = mockHttp()
  reply(scene(1500))
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const { state } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(1600)
  expect(state.error.value).toBe('二维码已过期')
  expect(request(1).signal?.aborted).toBe(true)
  slow.reply({ status: 'confirmed' })
  await flushPromises()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
test('系统时间向前跳过有效期时不再发送轮询', async () => {
  const { reply, fetchMock } = mockHttp()
  reply(scene())
  const { state } = mountLogic(useLoginScene)
  await flushPromises()
  vi.setSystemTime(Date.now() + 61000)
  await vi.advanceTimersByTimeAsync(1000)
  expect(state.error.value).toBe('二维码已过期')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

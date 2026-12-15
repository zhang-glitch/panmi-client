// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useLoginScene } from '@/components/auth/useLoginScene'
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
  const { state, unmount } = mountLogic(useLoginScene)
  await vi.advanceTimersByTimeAsync(1000)
  expect(state.error.value).toBe('暂时不可用')
  reply(scene())
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  state.retry()
  await vi.advanceTimersByTimeAsync(5000)
  expect(state.error.value).toBe('')
  expect(fetchMock).toHaveBeenCalledTimes(4)
  unmount()
  expect(request(3).signal?.aborted).toBe(true)
  slow.reply({ status: 'confirmed' }, httpStatus)
  await flushPromises()
  expect(state.error.value).toBe('')
  expect(fetchMock).toHaveBeenCalledTimes(4)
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
  expect(useSessionStore().login).toBe(true)
  expect(useSessionStore().user).toBeUndefined()
})

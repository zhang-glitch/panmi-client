// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import { useSessionStore } from '@/stores/session'
import { useResourceAccess } from '@/views/portal/resource/composables/useResourceAccess'
import { mountLogic, setupWeb } from '../../../../setup'
import { resource as guest, user } from '../../../../fixtures/portal'
import { mockHttp, pendingResponse } from '../../../../mocks/http'

setupWeb()
const resource = { ...guest, balance: 10 }
const link = { url: 'https://example.test/file' }

test.each([200, 401])('直达详情等待首轮身份结果，只读取当前资源一次 (%i)', async (status) => {
  const { fetchMock, request, reply } = mockHttp()
  const session = useSessionStore()
  const identity = pendingResponse()
  fetchMock.mockReturnValueOnce(identity.promise)
  const identifying = session.identify()
  const id = ref('old')
  const { state } = mountLogic(() => useResourceAccess(() => id.value))
  id.value = resource.id
  await flushPromises()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const signedIn = status === 200
  reply(signedIn ? { ...resource, isUnlocked: true } : guest)
  if (signedIn) reply(link)
  identity.reply(signedIn ? user : {}, status)
  await identifying
  await flushPromises()
  expect(request(1).path).toBe('/api/resource/file')
  expect(state.item.value?.id).toBe(resource.id)
  expect(fetchMock).toHaveBeenCalledTimes(signedIn ? 3 : 2)
  if (signedIn) expect(request(2).path).toBe('/api/resource/file/detail')
  expect(state.link.value).toEqual(signedIn ? link : undefined)
})

test('身份查询进入限流等待后可读公开摘要，倒计时不重复读取，登录后更新报价', async () => {
  const { fetchMock, reply } = mockHttp()
  const session = useSessionStore()
  session.identifying = true
  const { state } = mountLogic(() => useResourceAccess(() => resource.id))
  reply(guest)
  session.retryIn = 2
  await flushPromises()
  expect(state.item.value?.cost).toBe(2)
  session.retryIn = 1
  session.retryIn = 0
  await flushPromises()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  reply({ ...resource, cost: 0 })
  session.user = { ...user, role: 'admin' }
  session.identifying = false
  await flushPromises()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.item.value?.cost).toBe(0)
})

test('首屏身份确认前离开详情，不发起已过期的读取', async () => {
  const { fetchMock } = mockHttp()
  const session = useSessionStore()
  session.identifying = true
  const { unmount } = mountLogic(() => useResourceAccess(() => resource.id))
  unmount()
  session.user = user
  session.identifying = false
  await flushPromises()
  expect(fetchMock).not.toHaveBeenCalled()
})

function start() {
  const http = mockHttp()
  const session = useSessionStore()
  session.user = user
  http.reply(resource)
  const id = ref(resource.id)
  const { state, unmount } = mountLogic(() => useResourceAccess(() => id.value))
  return { ...http, session, id, state, unmount }
}

test('报价到达前与重复点击均不扣分，超时重试沿用原键，成功后更新授权并清除旧记录缓存', async () => {
  const { state, reply, request, fetchMock, session } = start()
  await state.unlock()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await flushPromises()
  reply({ message: '稍后再试' }, 503)
  reply(resource)
  await Promise.all([state.unlock(), state.unlock()])
  await flushPromises()
  expect(state.error.value).toBe('稍后再试')
  expect(request(1)).toMatchObject({
    path: '/api/resource/file/unlock',
    body: { expectedCost: 2 },
    method: 'POST',
  })
  expect(request(1).key).toBeTruthy()
  session.accountCache.unlocked.writer()({ items: [] })
  reply(link)
  await state.unlock()
  await state.unlock()
  expect(request(2).method).toBe('GET')
  expect(request(3).key).toBe(request(1).key)
  expect(fetchMock).toHaveBeenCalledTimes(4)
  expect(state.link.value).toEqual(link)
  expect(state.item.value?.isUnlocked).toBe(true)
  expect(session.accountCache.unlocked.read()).toBeUndefined()
})

test('价格变化只刷新报价，再次手动确认才使用新价格与新键', async () => {
  const { state, reply, request, fetchMock } = start()
  await flushPromises()
  reply({ code: 'PRICE_CHANGED' }, 409)
  reply({ ...resource, cost: 0 })
  await state.unlock()
  await flushPromises()
  expect(state.changed.value).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(3)
  expect(request(2).method).toBe('GET')
  reply(link)
  await state.unlock()
  expect(request(3).body).toEqual({ expectedCost: 0 })
  expect(request(3).key).not.toBe(request(1).key)
  expect(state.changed.value).toBe(false)
})

test('401 清空会话并提示登录，游客不读取私有详情', async () => {
  const { state, session, reply, fetchMock } = start()
  await flushPromises()
  reply({}, 401)
  reply({ ...resource, isUnlocked: true })
  await state.unlock()
  await flushPromises()
  expect(session.login).toBe(true)
  expect(session.user).toBeUndefined()
  expect(state.link.value).toBeUndefined()
  expect(fetchMock).toHaveBeenCalledTimes(3)
})

test('复看失败可以刷新，旧资源的详情不得写入当前资源', async () => {
  const { state, id, request, reply, fetchMock } = start()
  await flushPromises()
  reply({ ...resource, isUnlocked: true })
  reply({ message: '读取失败' }, 503)
  state.refresh()
  await flushPromises()
  expect(state.error.value).toBe('读取失败')
  const slow = pendingResponse()
  reply({ ...resource, isUnlocked: true })
  fetchMock.mockReturnValueOnce(slow.promise)
  state.refresh()
  await flushPromises()
  expect(request(4).path).toBe('/api/resource/file/detail')
  reply({ ...resource, id: 'next' })
  id.value = 'next'
  slow.reply(link)
  await flushPromises()
  expect(request(4).signal?.aborted).toBe(true)
  expect(state.item.value?.id).toBe('next')
  expect(state.link.value).toBeUndefined()
})

test.each([200, 503])('更换账号后忽略上个账号的解锁结果与旧摘要 (%i)', async (httpStatus) => {
  const { state, session, fetchMock, reply, request } = start()
  await flushPromises()
  const write = pendingResponse(),
    read = pendingResponse()
  fetchMock.mockReturnValueOnce(write.promise).mockReturnValueOnce(read.promise)
  const unlocked = state.unlock()
  session.user = { ...user, id: 'two' }
  // 等新布局挂载完毕、当前实例确实发起读取，随后再模拟用户刷新。
  await flushPromises()
  expect(request(2).path).toBe('/api/resource/file')
  reply(resource)
  state.refresh()
  write.reply(link)
  read.reply({ ...resource, isUnlocked: true }, httpStatus)
  await unlocked
  await flushPromises()
  expect(state.error.value).toBe('')
  expect(request(2).signal?.aborted).toBe(true)
  expect(state.item.value?.isUnlocked).toBeFalsy()
  expect(state.link.value).toBeUndefined()
  expect(state.busy.value).toBe(false)
})

test('未返回的写请求禁止刷新报价，离开页面后不处理旧操作的错误', async () => {
  const { state, unmount, fetchMock, session } = start()
  await flushPromises()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const task = state.unlock()
  state.refresh()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  unmount()
  slow.reply({}, 401)
  await task
  expect(session.login).toBe(false)
  expect(state.error.value).toBe('')
  expect(state.item.value).toBeUndefined()
})

test('超时后服务端已有授权，查详情恢复链接，不再扣分', async () => {
  const { state, reply, request, fetchMock } = start()
  await flushPromises()
  fetchMock.mockRejectedValueOnce(new TypeError('offline'))
  reply({ ...resource, isUnlocked: true })
  reply(link)
  await state.unlock()
  await flushPromises()
  expect(state.link.value).toEqual(link)
  expect(state.error.value).toBe('')
  expect(request(3).path).toBe('/api/resource/file/detail')
  expect(state.item.value?.isUnlocked).toBe(true)
  expect(fetchMock.mock.calls.filter(([, opts]) => opts?.method === 'POST')).toHaveLength(1)
})
test('不确定结果复查时价格已变，提示重新确认；余额不足显示赚分入口', async () => {
  const { state, reply } = start()
  await flushPromises()
  reply({}, 500)
  reply({ ...resource, cost: 5 })
  await state.unlock()
  await flushPromises()
  expect(state.changed.value).toBe(true)
  reply({ code: 'POINTS_INSUFFICIENT' }, 422)
  await state.unlock()
  expect(state.insufficient.value).toBe(true)
  expect(state.link.value).toBeUndefined()
})

test('同账号复核先更新余额，再确认异端授权，不能并发提交', async () => {
  const { state, session, fetchMock, reply } = start()
  await flushPromises()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  session.user = { ...user, balance: 5 }
  await flushPromises()
  expect(state.item.value?.balance).toBe(5)
  expect(state.busy.value).toBe(true)
  await state.unlock()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  reply(link)
  slow.reply({ ...resource, balance: 5, isUnlocked: true })
  await flushPromises()
  expect(state.link.value).toEqual(link)
  expect(state.busy.value).toBe(false)
  session.user = { ...user, balance: 5 }
  await flushPromises()
  expect(fetchMock).toHaveBeenCalledTimes(3)
})

test('同账号报价变化需重新确认，复核异常收起旧报价', async () => {
  const { state, session, reply } = start()
  await flushPromises()
  reply({ ...resource, cost: 4 })
  session.user = { ...user }
  await flushPromises()
  expect(state.changed.value).toBe(true)
  reply({}, 503)
  session.user = { ...user }
  await flushPromises()
  expect(state.item.value).toBeUndefined()
  expect(state.busy.value).toBe(false)
  expect(state.error.value).toBeTruthy()
})

test.each(['概览', '链接', '解锁'])('%s超时恢复操作入口，写请求只查授权', async (stage) => {
  const { state, reply, fetchMock, request } = start()
  await flushPromises()
  vi.useFakeTimers()
  if (stage === '链接') reply({ ...resource, isUnlocked: true })
  fetchMock.mockImplementationOnce(
    (_, options) =>
      new Promise((_, reject) => {
        const signal = options!.signal!
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      }),
  )
  if (stage === '解锁') reply(resource)
  const task = stage === '解锁' ? state.unlock() : state.refresh()
  await vi.advanceTimersByTimeAsync(stage === '解锁' ? 15000 : 10000)
  await task
  await flushPromises()
  expect(request(stage === '链接' ? 2 : 1).signal?.aborted).toBe(true)
  expect(state.error.value).toContain('超时')
  expect(state.busy.value).toBe(false)
  expect(state.reconciling.value).toBe(false)
  if (stage === '解锁') {
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(request(2).method).toBe('GET')
    reply(link)
    await state.unlock()
    expect(request(3).key).toBe(request(1).key)
  }
})

test('明确拒绝的解锁不查询或重复提交，保留服务端提示', async () => {
  const { state, reply, fetchMock } = start()
  await flushPromises()
  reply({ code: 'FORBIDDEN', message: '无权访问' }, 403)
  await state.unlock()
  expect(state.error.value).toBe('无权访问')
  expect(state.link.value).toBeUndefined()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test('会话过期后收到游客摘要，撤下登录态且不补查余额', async () => {
  const { reply, fetchMock } = mockHttp()
  const session = useSessionStore()
  session.user = user
  reply(guest)
  reply(guest)
  mountLogic(() => useResourceAccess(() => guest.id))
  await flushPromises()
  expect(session.login).toBe(true)
  expect(fetchMock.mock.calls.every(([path]) => path === '/api/resource/file')).toBe(true)
})

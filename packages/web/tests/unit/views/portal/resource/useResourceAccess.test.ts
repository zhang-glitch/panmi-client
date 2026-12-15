// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import { useSessionStore } from '@/stores/session'
import { useResourceAccess } from '@/views/portal/resource/composables/useResourceAccess'
import { mountLogic, setupWeb } from '../../../../setup'
import { resource, user } from '../../../../fixtures/portal'
import { mockHttp, pendingResponse } from '../../../../mocks/http'

setupWeb()
const link = { url: 'https://example.test/file' }

function start() {
  const http = mockHttp()
  const session = useSessionStore()
  session.user = user
  http.reply(resource)
  const id = ref(resource.id)
  const { state, unmount } = mountLogic(() => useResourceAccess(() => id.value))
  return { ...http, session, id, state, unmount }
}

test('报价到达前与重复点击均不扣分，超时重试沿用原键，成功后同步搜索标记', async () => {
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
  reply(link)
  await state.unlock()
  await state.unlock()
  expect(request(2).method).toBe('GET')
  expect(request(3).key).toBe(request(1).key)
  expect(fetchMock).toHaveBeenCalledTimes(4)
  expect(state.link.value).toEqual(link)
  expect(session.unlocked.has('file')).toBe(true)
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
  reply(resource)
  state.refresh()
  write.reply(link)
  read.reply({ ...resource, isUnlocked: true }, httpStatus)
  await unlocked
  await flushPromises()
  expect(state.error.value).toBe('')
  expect(request(2).signal?.aborted).toBe(true)
  expect(session.unlocked.size).toBe(0)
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
  expect(session.unlocked.size).toBe(0)
})

test('超时后服务端已有授权，查详情恢复链接，不再扣分', async () => {
  const { state, reply, request, fetchMock, session } = start()
  await flushPromises()
  fetchMock.mockRejectedValueOnce(new TypeError('offline'))
  reply({ ...resource, isUnlocked: true })
  reply(link)
  await state.unlock()
  await flushPromises()
  expect(state.link.value).toEqual(link)
  expect(state.error.value).toBe('')
  expect(request(3).path).toBe('/api/resource/file/detail')
  expect(session.unlocked.has(resource.id)).toBe(true)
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

test('明确拒绝的解锁不查询或重复提交，保留服务端提示', async () => {
  const { state, reply, fetchMock } = start()
  await flushPromises()
  reply({ code: 'FORBIDDEN', message: '无权访问' }, 403)
  await state.unlock()
  expect(state.error.value).toBe('无权访问')
  expect(state.link.value).toBeUndefined()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

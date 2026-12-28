// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { useSessionStore } from '@/stores/session'
import { usePoints } from '@/views/portal/account/composables/usePoints'
import { setupWeb, mountLogic } from '../../../../setup'
import { mockHttp, pendingResponse } from '../../../../mocks/http'

setupWeb()
const balance = { balance: 0, signedToday: false }
async function start() {
  const http = mockHttp()
  const id = ref<string | undefined>('one')
  http.reply(balance)
  const { state } = mountLogic(() => usePoints(() => id.value))
  await flushPromises()
  return { ...http, id, ...state }
}

test('余额为零仍可签到，防止重复提交，失败保留键，成功重新读取余额', async () => {
  const { checkIn, reply, points, request, status, fetchMock } = await start()
  reply({ message: '网络繁忙' }, 503)
  await Promise.all([checkIn(), checkIn()])
  expect(status.value).toBe('网络繁忙')
  reply({})
  reply({ balance: 1, signedToday: true })
  await checkIn()
  await checkIn()
  expect(request(1).key).toBeTruthy()
  expect(request(1).key).toBe(request(2).key)
  expect(request(3).path).toBe('/api/points/balance')
  expect(points.value?.balance).toBe(1)
  expect(status.value).toBe('今日已签到')
  expect(fetchMock).toHaveBeenCalledTimes(4)
})

test('兑换仅对相同载荷重用键，成功清空输入，余额查询失败只重试读取', async () => {
  const { code, exchange, reply, request, points, status, receipt, refresh } = await start()
  await exchange()
  code.value = 'first'
  reply({}, 503)
  reply({}, 503)
  await exchange()
  await exchange()
  expect(request(1).key).toBeTruthy()
  expect(request(2).key).toBe(request(1).key)
  code.value = 'second'
  reply({ delta: 3, balance: 3 })
  reply({ message: '查询失败' }, 503)
  await exchange()
  expect(request(3).body).toEqual({ code: 'second' })
  expect(request(3).key).not.toBe(request(1).key)
  expect(code.value).toBe('')
  expect(points.value).toBeUndefined()
  expect(receipt.value).toBe('兑换成功，+3 积分')
  expect(status.value).toContain('余额刷新失败')
  reply({}, 503)
  await refresh()
  expect(receipt.value).toBe('兑换成功，+3 积分')
  reply(balance)
  await refresh()
  expect(request(5).method).toBe('GET')
  expect(request(6).method).toBe('GET')
  expect(receipt.value).toBe('')
  expect(points.value).toEqual(balance)
})

test('退出时清空输入，旧请求无法覆盖新账号的余额', async () => {
  const { id, code, points, exchange, reply, fetchMock, refresh } = await start()
  code.value = 'test'
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const task = exchange()
  id.value = undefined
  await refresh()
  expect(code.value).toBe('')
  expect(points.value).toBeUndefined()
  reply({ ...balance, balance: 100 })
  id.value = 'two'
  slow.reply({})
  await task
  await flushPromises()
  expect(points.value?.balance).toBe(100)
  expect(fetchMock).toHaveBeenCalledTimes(3)
})

test('签到回包晚于切换账号时，不修改新用户状态', async () => {
  const { id, checkIn, fetchMock, reply, status, points } = await start()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const pending = checkIn()
  reply(balance)
  id.value = 'two'
  slow.reply({})
  await pending
  await flushPromises()
  expect(points.value?.signedToday).toBe(false)
  expect(status.value).toBe('')
  expect(fetchMock).toHaveBeenCalledTimes(3)
})

test.each([200, 503])('旧余额响应不覆盖当前账号状态 (%i)', async (httpStatus) => {
  const { id, refresh, fetchMock, reply, status, points } = await start()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const pending = refresh()
  reply({ ...balance, balance: 10 })
  id.value = 'two'
  await flushPromises()
  slow.reply(balance, httpStatus)
  await pending
  expect(points.value?.balance).toBe(10)
  expect(status.value).toBe('')
})

test('读取余额时会话过期，提示重新登录', async () => {
  const { refresh, reply } = await start()
  reply({ code: 'LOGIN_REQUIRED' }, 401)
  await refresh()
  expect(useSessionStore().login).toBe(true)
})

test('兑换响应丢失后清空重贴和改变大小写不重复领取，成功后再领使用新键', async () => {
  const { code, exchange, fetchMock, reply, request } = await start()
  code.value = 'demo'
  fetchMock.mockRejectedValueOnce(new Error('offline'))
  await exchange()
  code.value = ''
  code.value = ' DEMO '
  reply({})
  reply(balance)
  await exchange()
  expect(request(2).body).toEqual({ code: 'DEMO' })
  expect(request(2).key).toBe(request(1).key)
  code.value = 'DEMO'
  reply({})
  reply(balance)
  await exchange()
  expect(request(4).key).not.toBe(request(2).key)
})

test('跨日签到和兑换发生请求标识冲突时仅在用户下次确认后换键', async () => {
  const { code, checkIn, exchange, request, reply, fetchMock } = await start()
  for (const run of [checkIn, exchange]) {
    if (run === exchange) code.value = 'DEMO'
    const index = fetchMock.mock.calls.length
    reply({ code: 'IDEMPOTENCY_CONFLICT' }, 409)
    await run()
    expect(fetchMock.mock.calls).toHaveLength(index + 1)
    reply({})
    reply(balance)
    await run()
    expect(request(index + 1).key).not.toBe(request(index).key)
  }
})

test('停留在个人中心跨北京时间零点只重读余额，保留兑换输入', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  vi.setSystemTime(new Date('2026-12-22T23:59:59+08:00'))
  const { code, points, checkIn, reply, request, fetchMock } = await start()
  reply({})
  reply({ balance: 1, signedToday: true })
  await checkIn()
  code.value = 'DRAFT'
  reply({ balance: 1, signedToday: false })
  await vi.advanceTimersByTimeAsync(1000)
  expect(request(3).path).toBe('/api/points/balance')
  expect(fetchMock).toHaveBeenCalledTimes(4)
  expect(points.value?.signedToday).toBe(false)
  expect(code.value).toBe('DRAFT')
})

test('跨日返回不复用昨天的余额，未确认的签到也使用新日请求键', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-22T23:59:59+08:00'))
  const { id, points, checkIn, reply, request } = await start()
  reply({}, 503)
  await checkIn()
  vi.setSystemTime(new Date('2026-12-23T00:00:00+08:00'))
  reply({})
  reply({ balance: 1, signedToday: true })
  await checkIn()
  expect(request(2).key).not.toBe(request(1).key)
  id.value = undefined
  vi.setSystemTime(new Date('2026-12-24T00:00:00+08:00'))
  reply(balance)
  id.value = 'one'
  await flushPromises()
  expect(points.value?.signedToday).toBe(false)
})

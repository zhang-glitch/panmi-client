// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils'
import { test, expect, vi } from 'vitest'
import { getTransactions } from '@/api/points'
import { useRecords } from '@/modules/records/useRecords'
import { useSessionStore } from '@/stores/session'
import { setupWeb, mountLogic } from '../../../setup'
import { mockHttp, pendingResponse } from '../../../mocks/http'
import { user } from '../../../fixtures/portal'

setupWeb()
test('迟到的触底通知不会打断首屏或覆盖末页，离开后不再刷新', async () => {
  const { reply, fetchMock } = mockHttp()
  reply({ items: [{ id: '1' }], nextCursor: 'second' })
  const { state, unmount } = mountLogic(() => useRecords(getTransactions))
  await state.next()
  await flushPromises()
  reply({ items: [{ id: '2' }] })
  await state.next()
  await state.next()
  unmount()
  await state.refilter()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.rows.value).toEqual([{ id: '1' }, { id: '2' }])
})

test('离开列表后已有游标也不能继续加载', async () => {
  const { reply, fetchMock } = mockHttp()
  reply({ items: [], nextCursor: 'more' })
  const { state, unmount } = mountLogic(() => useRecords(getTransactions))
  await flushPromises()
  unmount()
  await state.next()
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
test('续页失败保留原记录，重试使用同一游标，游标失效从第一页重查', async () => {
  const { reply, request, fetchMock } = mockHttp()
  reply({ items: [{ id: 1 }], nextCursor: 'next+' })
  const { state } = mountLogic(() => useRecords(getTransactions))
  await flushPromises()
  reply({ message: '失败' }, 503)
  await Promise.all([state.next(), state.next()])
  expect(state.rows.value).toHaveLength(1)
  expect(state.error.value).toBe('失败')
  reply({ code: 'CURSOR_INVALID' }, 400)
  await state.next()
  expect(request(1).path).toBe('/api/points/transactions?cursor=next%2B')
  expect(request(2).path).toBe(request(1).path)
  reply({ items: [{ id: 2 }] })
  await state.next()
  expect(request(3).path).toBe('/api/points/transactions')
  expect(state.rows.value).toEqual([{ id: 2 }])
  expect(fetchMock).toHaveBeenCalledTimes(4)
})
test.each([200, 401])('切换筛选忽略旧响应 %i，当前会话失效才发起登录', async (status) => {
  const { fetchMock, reply, request } = mockHttp()
  const session = useSessionStore()
  session.user = user
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const { state } = mountLogic(() => useRecords(getTransactions))
  reply({ items: [{ id: 'new' }], nextCursor: 'abc' })
  await state.reset()
  slow.reply({ items: [] }, status)
  await flushPromises()
  expect(session.login).toBe(false)
  expect(request(0).signal?.aborted).toBe(true)
  expect(state.rows.value).toEqual([{ id: 'new' }])
  reply({}, 401)
  await state.next()
  expect(session.user).toBeUndefined()
  expect(session.login).toBe(true)
})

test('保留分页与游标，相关写入、跨条件或超时后不再复用', async () => {
  const { reply, fetchMock, request } = mockHttp()
  const cache = useSessionStore().accountCache
  const mountPage = (key = 'a') =>
    mountLogic(() => useRecords(getTransactions, cache.transactions, () => key))
  reply({ items: [{ id: '1' }], nextCursor: 'second' })
  const first = mountPage()
  await flushPromises()
  first.unmount()
  const second = mountPage()
  expect(second.state.rows.value[0].id).toBe('1')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  reply({ items: [{ id: '2' }] })
  await second.state.next()
  expect(request(1).path).toContain('cursor=second')
  second.unmount()
  expect(mountPage().state.rows.value).toHaveLength(2)
  expect(cache.transactions.read('b')).toBeUndefined()
  const late = cache.transactions.writer('a')
  await cache.change(['transactions'], Promise.resolve())
  late({ items: [] })
  expect(cache.transactions.read('a')).toBeUndefined()
  vi.useFakeTimers()
  cache.transactions.writer('a')({ items: [] })
  vi.advanceTimersByTime(60001)
  expect(cache.transactions.read('a')).toBeUndefined()
})

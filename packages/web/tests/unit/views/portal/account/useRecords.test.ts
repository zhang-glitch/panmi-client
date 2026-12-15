// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils'
import { test, expect } from 'vitest'
import { getTransactions } from '@/api/points'
import { useRecords } from '@/views/portal/account/composables/useRecords'
import { useSessionStore } from '@/stores/session'
import { setupWeb, mountLogic } from '../../../../setup'
import { mockHttp, pendingResponse } from '../../../../mocks/http'
import { user } from '../../../../fixtures/portal'

setupWeb()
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

// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { setupWeb, mountLogic } from '../../setup'
import { mockHttp, pendingResponse } from '../../mocks/http'
import { useInbox } from '@/modules/messages/useInbox'

setupWeb()
const note = { id: 'one', title: '公告', body: '内容', read: false }
const first = { items: [note], snapshot: 'initial', nextCursor: 'page2' }

test('翻页和全部已读互斥，重复操作不额外请求，首屏快照保持不变', async () => {
  const { reply, fetchMock, request } = mockHttp()
  reply(first)
  const { state } = mountLogic(() => useInbox(true, vi.fn()))
  await flushPromises()
  const next = pendingResponse()
  fetchMock.mockReturnValueOnce(next.promise)
  const load = state.load()
  await state.load()
  await state.mark()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  next.reply({ items: [{ ...note, id: 'two' }], snapshot: 'later' })
  await load
  const all = pendingResponse()
  fetchMock.mockReturnValueOnce(all.promise)
  const done = state.mark()
  await state.mark()
  await state.load()
  expect(fetchMock).toHaveBeenCalledTimes(3)
  expect(request(2).body).toEqual({ snapshot: 'initial' })
  all.reply({ ok: true })
  await done
  expect(state.notes.value.map((n) => n.read)).toEqual([true, true])
  expect(state.markingAll.value).toBe(false)
})

test.each([200, 503])('消息下线后忽略旧分页响应 %i，重复点击同条消息只写入一次', async (status) => {
  const { reply, fetchMock } = mockHttp()
  reply(first)
  const { state } = mountLogic(() => useInbox(true, vi.fn()))
  await flushPromises()
  const next = pendingResponse()
  fetchMock.mockReturnValueOnce(next.promise)
  const load = state.load()
  reply({}, 404)
  await Promise.all([state.mark(note), state.mark(note)])
  expect(fetchMock).toHaveBeenCalledTimes(3)
  next.reply({ items: [{ ...note, id: 'two' }] }, status)
  await load
  expect(state.notes.value).toEqual([])
  expect(state.cursor.value).toBe('')
  expect(state.error.value).toContain('消息已变化')
})

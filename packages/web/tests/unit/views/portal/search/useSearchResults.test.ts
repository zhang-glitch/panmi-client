// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { parseSearchQuery } from '@/views/portal/search/query'
import { useSearchResults } from '@/views/portal/search/composables/useSearchResults'
import { resource } from '../../../../fixtures/portal'
import { mountLogic, setupWeb } from '../../../../setup'
import { mockHttp, pendingResponse } from '../../../../mocks/http'

setupWeb()
function start() {
  const query = parseSearchQuery({ keyword: 'test' })
  const sentinel = ref<HTMLElement | null>(null)
  return mountLogic(() => ({ ...useSearchResults(query, sentinel), sentinel }))
}

test.each([200, 503])('慢查询提示、重复续页防护及旧请求晚返回 (%i)', async (httpStatus) => {
  vi.useFakeTimers()
  const { fetchMock, reply, request } = mockHttp()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const { state } = start()
  const first = state.load()
  await state.load()
  await vi.advanceTimersByTimeAsync(4000)
  expect(state.slow.value).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  reply({ items: [resource], partial: true })
  await state.load(true)
  expect(request(0).signal?.aborted).toBe(true)
  slow.reply({ items: [{ ...resource, id: 'old' }] }, httpStatus)
  await first
  expect(state.error.value).toBe('')
  expect(state.slow.value).toBe(false)
  expect(state.partial.value).toBe(true)
  expect(state.rows.value).toEqual([resource])
})

test('触底加载下一页，游标失效后重新查询，卸载时停止观察', async () => {
  const { reply, request, fetchMock } = mockHttp()
  const disconnect = vi.fn()
  let intersect!: (entries: { isIntersecting: boolean }[]) => void
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof intersect) {
        intersect = callback
      }
      observe() {}
      disconnect = disconnect
    },
  )
  const { state, unmount } = start()
  reply({ items: [resource], nextCursor: 'bad' })
  await state.load(true)
  state.sentinel.value = document.createElement('button')
  await nextTick()
  intersect([{ isIntersecting: false }])
  expect(fetchMock).toHaveBeenCalledTimes(1)
  reply({ code: 'CURSOR_INVALID', message: '已过期' }, 400)
  intersect([{ isIntersecting: true }])
  await flushPromises()
  expect(state.cursor.value).toBe('')
  expect(state.error.value).toBe('已过期')
  expect(state.rows.value).toHaveLength(1)
  reply({ items: [] })
  await state.load(true)
  expect(request(2).path).not.toContain('cursor=')
  expect(state.rows.value).toEqual([])
  unmount()
  expect(disconnect).toHaveBeenCalledOnce()
})

test('无自动观察能力时仍可持游标手动翻页', async () => {
  vi.stubGlobal('IntersectionObserver', undefined)
  const { reply, request } = mockHttp()
  const { state } = start()
  reply({ items: [resource], nextCursor: 'second' })
  await state.load(true)
  state.sentinel.value = document.createElement('button')
  await nextTick()
  reply({ items: [] })
  await state.load()
  expect(request(1).path).toContain('cursor=second')
  expect(state.rows.value).toEqual([resource])
})

test('超时保留游标，重试后迟到响应不改变列表，五分钟后需重查', async () => {
  vi.useFakeTimers()
  const { fetchMock, request, reply } = mockHttp()
  const { state } = start()
  reply({ items: [resource], nextCursor: 'second' })
  await state.load(true)
  const pending = pendingResponse()
  fetchMock.mockReturnValueOnce(pending.promise)
  const stale = state.load()
  await vi.advanceTimersByTimeAsync(35000)
  expect(request(1).signal?.aborted).toBe(true)
  expect(state.error.value).toContain('超时')
  expect(state.loading.value).toBe(false)
  reply({ items: [] })
  await state.load()
  expect(request(2).path).toBe(request(1).path)
  pending.reply({ items: [resource] })
  await stale
  expect(state.rows.value).toHaveLength(1)
  expect(state.expired()).toBe(false)
  await vi.advanceTimersByTimeAsync(265000)
  expect(state.expired()).toBe(true)
})

test('补搜的迟到结果和失败不改变原列表，切词和卸载取消等待', async () => {
  const { fetchMock, request, reply } = mockHttp()
  const { state, unmount } = start()
  const pending = pendingResponse()
  const partial = { items: [resource], partial: true, supplement: 'try+one' }
  reply(partial)
  fetchMock.mockReturnValueOnce(pending.promise)
  await state.load(true)
  expect(state.updates.checking.value).toBe(true)
  expect(request(1).path).toContain('supplement=try%2Bone')
  reply(partial)
  reply({ message: '超时' }, 503)
  await state.load(true)
  expect(request(1).signal?.aborted).toBe(true)
  pending.reply({ added: 5, updateCursor: 'stale' })
  await flushPromises()
  expect(state.updates.added.value).toBe(0)
  expect(state.updates.checking.value).toBe(false)
  expect(state.error.value).toBe('')
  reply(partial)
  reply({ items: [] })
  await state.load(true)
  await flushPromises()
  expect(state.rows.value).toEqual([resource])
  await state.updates.apply()
  reply(partial)
  reply({ updateCursor: 'empty', added: 0 })
  await state.load(true)
  await flushPromises()
  expect(state.updates.added.value).toBe(0)
  reply(partial)
  fetchMock.mockReturnValueOnce(pendingResponse().promise)
  await state.load(true)
  unmount()
  expect(request(9).signal?.aborted).toBe(true)
})
test.each([200, 503])('切换快照期间拦截重复提交和续页，切词阻止过期提交 %i', async (status) => {
  const { fetchMock, request, reply } = mockHttp()
  const { state } = start()
  reply({ items: [resource], partial: true, supplement: 'ticket', nextCursor: 'old' })
  reply({ added: 1, updateCursor: 'new' })
  await state.load(true)
  await flushPromises()
  const late = pendingResponse()
  fetchMock.mockReturnValueOnce(late.promise)
  const changing = state.updates.apply()
  await state.updates.apply()
  await state.load()
  expect(fetchMock).toHaveBeenCalledTimes(3)
  expect(request(2).path).toContain('cursor=new')
  reply({ items: [] })
  await state.load(true)
  late.reply({ items: [resource] }, status)
  await changing
  expect(state.rows.value).toEqual([])
  expect(state.updates.notice.value).toBe('')
})

test.each(['超时', '失败'])('新条件首屏%s后移除上次结果', async (kind) => {
  vi.useFakeTimers()
  const { fetchMock, reply } = mockHttp()
  reply({ items: [resource] })
  const { state } = start()
  await state.load(true)
  const wait = pendingResponse()
  fetchMock.mockReturnValueOnce(wait.promise)
  const task = state.load(true, true)
  expect(state.rows.value).toEqual([resource])
  if (kind === '超时') await vi.advanceTimersByTimeAsync(35000)
  wait.reply({ message: '失败' }, 503)
  await task
  expect(state.rows.value).toEqual([])
  expect(state.error.value).toContain(kind)
})

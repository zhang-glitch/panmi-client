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
test('连续分页去重，不创建空分块，切换查询后允许相同资源再次出现', async () => {
  const { reply } = mockHttp()
  const { state } = start()
  const second = { ...resource, id: 'second' }
  reply({ items: [resource], nextCursor: 'a' })
  await state.load(true)
  reply({ items: [resource], nextCursor: 'b' })
  await state.load()
  expect(state.pages.value).toHaveLength(1)
  reply({ items: [resource, second, second] })
  await state.load()
  expect(state.pages.value).toEqual([[resource], [second]])
  reply({ items: [second, resource] })
  await state.load(true)
  expect(state.rows.value).toEqual([second, resource])
})
test('深度分页只替换下架命中的分块，重复下架保留数组引用', async () => {
  const { reply } = mockHttp()
  const { state } = start()
  for (let i = 0; i < 21; i++) {
    reply({
      items: Array.from({ length: 20 }, (_, j) => ({ ...resource, id: String(i * 20 + j) })),
      nextCursor: 'c' + i,
    })
    await state.load(i === 0)
  }
  const before = state.pages.value
  reply({ items: [], removed: ['9999'], nextCursor: 'c21' })
  await state.load()
  expect(state.pages.value).toBe(before)
  reply({ items: [], removed: ['9999', '21'], nextCursor: 'c22' })
  await state.load()
  expect(state.pages.value.filter((page, i) => page !== before[i])).toHaveLength(1)
  expect(state.pages.value[1]).toHaveLength(19)
  const after = state.pages.value
  reply({ items: [], removed: ['21', '9999'], nextCursor: 'c23' })
  await state.load()
  expect(state.pages.value).toBe(after)
  reply({ items: [], removed: ['22'] })
  await state.load()
  expect(state.rows.value).toHaveLength(418)
})
test('搜索返回重复游标时保留已读页并停用自动加载', async () => {
  const { reply } = mockHttp()
  const { state } = start()
  reply({ items: [resource], nextCursor: 'a' })
  await state.load(true)
  reply({ items: [resource], nextCursor: 'a' })
  await state.load()
  expect(state.rows.value).toHaveLength(1)
  expect(state.cursor.value).toBe('')
  expect(state.error.value).toContain('分页信息已失效')
})
test('首搜等待期间多次切换，等首搜完成后只筛选最后一项', async () => {
  const http = mockHttp()
  const query = parseSearchQuery({ keyword: 'test' })
  const { state } = mountLogic(() => useSearchResults(query, ref(null)))
  const first = pendingResponse()
  http.fetchMock.mockReturnValueOnce(first.promise)
  const pending = state.load(true)
  query.type = ['a']
  await state.load(true, true)
  query.type = ['b']
  await state.load(true, true)
  expect(http.fetchMock).toHaveBeenCalledOnce()
  http.reply({ snapshot: 'first', total: 0, items: [] })
  first.reply({ snapshot: 'first', items: [resource] })
  await pending
  expect(http.request(1).path).toContain('type=b&snapshot=first')
  expect(state.rows.value).toEqual([])
  expect(state.loading.value).toBe(false)
  query.type = []
  http.reply({ snapshot: 'first', items: [resource] })
  await state.load(true, true)
  expect(http.fetchMock).toHaveBeenCalledTimes(3)
  expect(http.request(2).path).toContain('snapshot=first')
  expect(state.rows.value).toEqual([resource])
})

test('回拨时钟不延长轮询窗口和凭证，JSON 轮询只读取变更', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', undefined)
  const { reply, fetchMock, request } = mockHttp()
  const { state } = start()
  const p = {
    items: [resource],
    running: true,
    grouped: true,
    total: 1,
    typeCounts: { [resource.type]: 1 },
    snapshot: 's',
    remainingMs: 295000,
    progressVersion: 'b'.repeat(24),
  }
  reply(p)
  await state.load(true)
  const preview = state.pages.value
  reply({ ...p, items: [], remainingMs: 290000 })
  await vi.advanceTimersByTimeAsync(2500)
  expect(request(1).path).toContain('progressVersion=' + p.progressVersion)
  expect(state.pages.value).toBe(preview)
  expect(state.rows.value).toEqual([resource])
  fetchMock.mockRejectedValue(new Error('offline'))
  vi.setSystemTime(Date.now() - 300000)
  await vi.advanceTimersByTimeAsync(36000)
  expect(state.interrupted.value).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(15)
  await vi.advanceTimersByTimeAsync(260000)
  expect(state.expired()).toBe(true)
})
test.each([true, false])('分组内容相同只切换完成状态，原先运行 %s', async (running) => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', Stream)
  const { reply } = mockHttp()
  const { state } = start()
  const p = {
    grouped: true,
    items: [
      { ...resource, id: 'a1', type: 'a' },
      { ...resource, id: 'b1', type: 'b' },
    ],
    total: 2,
    typeCounts: { a: 1, b: 1 },
    remainingMs: 298000,
  }
  reply({ ...p, running, partial: running, snapshot: 'old' })
  await state.load(true)
  reply({ ...p, running: !running, partial: !running, snapshot: 'new' })
  await state.renew()
  expect(state.refresh.state.value).toBeUndefined()
  expect(state.partial.value).toBe(!running)
  expect(state.running.value).toBe(!running)
  if (!running) expect(Stream.current.url).toContain('snapshot=new')
  else expect(Stream.current.close).toHaveBeenCalledOnce()
})

test.each([0, 500])('续页告知剩余 %i 毫秒，改排序不再发送旧凭证', async (remainingMs) => {
  vi.useFakeTimers()
  const q = parseSearchQuery({ keyword: 'test', type: 'a' })
  const { state } = mountLogic(() => useSearchResults(q, ref(null)))
  const { reply, request } = mockHttp()
  const p = { running: false, partial: false, snapshot: 's', typeCounts: { a: 41 }, total: 41 }
  reply({ ...p, items: [resource], nextCursor: 'c1', remainingMs: 300000 })
  await state.load(true)
  reply({ ...p, items: [{ ...resource, id: '2' }], nextCursor: 'c2', remainingMs })
  await state.load()
  await vi.advanceTimersByTimeAsync(remainingMs)
  expect(state.expired()).toBe(true)
  expect(state.rows.value).toHaveLength(2)
  q.sort = 'relevance'
  reply({ ...p, items: [resource], snapshot: 'new', remainingMs: 300000 })
  await state.load(true, true)
  expect(request(2).path).not.toMatch(/snapshot=|cursor=/)
})

test.each(['online', 'visible', 'manual', 'expired'])('分组进度中断后单次恢复 %s', async (mode) => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', undefined)
  const { reply, fetchMock, request } = mockHttp()
  const { state } = start()
  const p = {
    grouped: true,
    items: [resource],
    running: true,
    partial: true,
    total: 1,
    typeCounts: { [resource.type]: 1 },
    snapshot: 's',
    remainingMs: 298000,
  }
  reply(p)
  await state.load(true)
  fetchMock.mockRejectedValue(new Error('offline'))
  await vi.advanceTimersByTimeAsync(38000)
  const n = fetchMock.mock.calls.length
  expect(state.interrupted.value).toBe(true)
  expect(state.running.value).toBe(false)
  await vi.advanceTimersByTimeAsync(5000)
  expect(fetchMock).toHaveBeenCalledTimes(n)
  if (mode === 'expired') await vi.advanceTimersByTimeAsync(300000)
  const done = {
    ...p,
    running: false,
    partial: false,
    total: 10,
    typeCounts: { [resource.type]: 10 },
    remainingMs: 240000,
  }
  if (mode !== 'manual') reply(done)
  if (mode === 'visible') document.dispatchEvent(new Event('visibilitychange'))
  else window.dispatchEvent(new Event('online'))
  window.dispatchEvent(new Event('online'))
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(500)
  if (mode === 'expired') {
    expect(fetchMock).toHaveBeenCalledTimes(n)
    expect(state.error.value).toContain('过期')
    expect(state.interrupted.value).toBe(false)
    return
  }
  expect(request(n).path).toContain('snapshot=s&poll=1')
  expect(fetchMock).toHaveBeenCalledTimes(n + 1)
  if (mode === 'manual') {
    expect(state.interrupted.value).toBe(true)
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(10000)
    expect(fetchMock).toHaveBeenCalledTimes(n + 1)
    reply(done)
    state.retryProgress()
    await vi.advanceTimersByTimeAsync(10)
    expect(request(n + 1).path).toContain('snapshot=s&poll=1')
  }
  expect(state.interrupted.value).toBe(false)
  expect(state.total.value).toBe(10)
  expect(state.rows.value).toHaveLength(1)
})

test('SSE 同一轮的新期限也适用于后续筛选', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', Stream)
  const { reply, request } = mockHttp()
  const { state } = start()
  const page = {
    snapshot: 's',
    grouped: true,
    running: true,
    total: 1,
    typeCounts: { [resource.type]: 1 },
    items: [resource],
    remainingMs: 300000,
  }
  reply(page)
  await state.load(true)
  Stream.current.send({ ...page, remainingMs: 400 })
  Stream.current.send({ ...page, remainingMs: 299999 })
  await vi.advanceTimersByTimeAsync(400)
  expect(state.expired()).toBe(true)
  reply({ ...page, running: false, snapshot: 'fresh' })
  await state.load(true, true)
  expect(request(1).path).not.toContain('snapshot=')
})

test('空续页等待中有资源下架且总数不变时，重新观察触底并读取补位资源', async () => {
  vi.stubGlobal('EventSource', Stream)
  let intersect!: (entries: { isIntersecting: boolean }[]) => void
  const observe = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(fn: typeof intersect) {
        intersect = fn
      }
      observe = observe
      disconnect = vi.fn()
    },
  )
  const { reply, request } = mockHttp()
  const { state } = start()
  reply({ items: [resource], running: true, nextCursor: 'a', snapshot: 's', total: 1 })
  await state.load(true)
  reply({ items: [], running: true, nextCursor: 'b', total: 1 })
  await state.load()
  state.sentinel.value = document.createElement('button')
  await nextTick()
  expect(observe).not.toHaveBeenCalled()
  Stream.current.send({
    items: [],
    running: true,
    removed: [resource.id],
    total: 1,
    typeCounts: { drive: 1 },
  })
  await nextTick()
  expect(observe).toHaveBeenCalledOnce()
  const replacement = { ...resource, id: 'next' }
  reply({ items: [replacement], total: 1, running: false })
  intersect([{ isIntersecting: true }])
  await flushPromises()
  expect(request(2).path).toContain('cursor=b')
  expect(state.rows.value).toEqual([replacement])
})
test('筛选凭证被拒后，手动重试按当前条件重搜，不再使用失效凭证或旧首屏', async () => {
  const http = mockHttp()
  const query = parseSearchQuery({ keyword: 'test' })
  const { state } = mountLogic(() => useSearchResults(query, ref(null)))
  http.reply({ snapshot: 'old', items: [resource] })
  await state.load(true)
  query.type = ['quark']
  http.reply({ code: 'CURSOR_INVALID', message: '筛选凭证无效' }, 400)
  await state.load(true, true)
  expect(state.error.value).toBe('筛选凭证无效')
  expect(http.fetchMock).toHaveBeenCalledTimes(2)
  http.reply({ snapshot: 'new', items: [] })
  await state.load(true, true)
  expect(http.request(2).path).toContain('type=quark')
  expect(state.error.value).toBe('')
  query.type = []
  http.reply({ snapshot: 'new', items: [] })
  await state.load(true, true)
  expect(http.request(3).path).toContain('snapshot=new')
})
test('在第 4 分钟筛选，详情返回时仍按原快照的 5 分钟期限检查更新', async () => {
  vi.useFakeTimers()
  const http = mockHttp()
  const query = parseSearchQuery({ keyword: 'test' })
  const { state } = mountLogic(() => useSearchResults(query, ref(null)))
  const page = { snapshot: 'first', remainingMs: 300000, items: [resource], nextCursor: 'c1' }
  http.reply(page)
  await state.load(true)
  await vi.advanceTimersByTimeAsync(240000)
  query.type = ['quark']
  http.reply(page)
  await state.load(true, true)
  expect(state.expired()).toBe(false)
  await vi.advanceTimersByTimeAsync(60000)
  expect(state.expired()).toBe(true)
})
test('同轮筛选只复用凭证、分页带原游标，切换身份和主动重搜不复用旧快照', async () => {
  vi.useFakeTimers()
  const http = mockHttp()
  const query = parseSearchQuery({ keyword: 'test' })
  const { state } = mountLogic(() => useSearchResults(query, ref(null)))
  const page = {
    snapshot: 's1',
    typeCounts: { a: 25, b: 2 },
    total: 27,
    items: [resource],
    nextCursor: 'c1',
  }
  http.reply(page)
  await state.load(true)
  expect(state.total.value).toBe(27)
  query.type = ['a']
  http.reply({ ...page, total: 25, nextCursor: 'c2' })
  await state.load(true, true)
  expect(http.request(1).path).toContain('type=a&snapshot=s1')
  expect(state.total.value).toBe(25)
  query.type = []
  http.reply({ ...page, total: 26, items: [{ ...resource, id: 'fresh' }] })
  await state.load(true, true)
  expect(state.rows.value[0].id).toBe('fresh')
  expect(state.total.value).toBe(26)
  http.reply({ items: [resource] })
  await state.load()
  expect(http.request(3).path).toContain('cursor=c1')
  expect(http.request(3).path).not.toContain('snapshot')
  expect(state.total.value).toBe(26)
  query.range = 'day'
  const late = pendingResponse()
  http.fetchMock.mockReturnValueOnce(late.promise)
  const task = state.load(true, true)
  expect(state.typeCounts.value).toBeUndefined()
  expect(state.filtering.value).toBe(true)
  query.range = 'all'
  http.reply(page)
  await state.load(true, true)
  late.reply({ ...page, total: 0 })
  await task
  expect(state.total.value).toBe(27)
  expect(state.filtering.value).toBe(false)
  query.type = ['a']
  http.reply({ ...page, items: [], total: 0, removed: [resource.id] })
  await state.load(true, true)
  expect(state.rows.value).toHaveLength(0)
  expect(http.request(6).path).toContain('snapshot=s1')
  await vi.advanceTimersByTimeAsync(31000)
  http.reply({ ...page, snapshot: 's2' })
  await state.load(true, true)
  expect(http.request(7).path).toContain('snapshot=s1')
  http.reply(page)
  await state.load(true, true, true)
  expect(http.request(8).path).not.toContain('snapshot')
  http.reply(page)
  await state.load(true)
  expect(http.request(9).path).not.toContain('snapshot')
})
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
  const rect = vi.spyOn(state.sentinel.value, 'getBoundingClientRect')
  rect.mockReturnValueOnce(new DOMRect(0, innerHeight + 600, 100, 44))
  intersect([{ isIntersecting: true }])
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
  reply({ remainingMs: 300000, items: [resource], nextCursor: 'second' })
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

test('同轮静默更新计数、补齐三条，保留已展示预览并追加新分组', async () => {
  vi.useFakeTimers()
  const { request, reply, fetchMock } = mockHttp()
  const { state } = start()
  const a = { ...resource, id: 'a', type: 'baidu' }
  const b = { ...resource, id: 'b', type: 'quark' }
  reply({ items: [a], running: true, grouped: true, snapshot: 'key', typeCounts: { baidu: 1 } })
  await state.load(true)
  reply({ items: [], running: true })
  await vi.advanceTimersByTimeAsync(2500)
  expect(request(1).path).toContain('snapshot=key&poll=1')
  expect(state.rows.value).toEqual([a])
  reply({
    items: [b, a, { ...a, id: '2' }, { ...a, id: '3' }, { ...a, id: '4' }],
    grouped: true,
    running: false,
    typeCounts: { baidu: 5, quark: 1 },
    total: 6,
  })
  await vi.advanceTimersByTimeAsync(2500)
  expect(state.groupOrder.value).toEqual(['baidu'])
  expect(state.rows.value.map((r) => r.id)).toEqual(['a', 'b', '2', '3'])
  expect(state.total.value).toBe(6)
  await vi.advanceTimersByTimeAsync(3000)
  expect(fetchMock).toHaveBeenCalledTimes(3)
})

test('进度查询出错保留原列表，切换搜索取消迟到的进度请求', async () => {
  vi.useFakeTimers()
  const { request, reply, fetchMock } = mockHttp()
  const { state } = start()
  reply({ items: [resource], running: true, snapshot: 's' })
  await state.load(true)
  reply({}, 503)
  await vi.advanceTimersByTimeAsync(2500)
  expect(state.error.value).toBe('')
  const pending = pendingResponse()
  fetchMock.mockReturnValueOnce(pending.promise)
  await vi.advanceTimersByTimeAsync(2500)
  reply({ items: [] })
  await state.load(true)
  expect(request(2).signal?.aborted).toBe(true)
  pending.reply({ items: [resource] })
  await flushPromises()
  expect(state.rows.value).toEqual([])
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

test('暂时没有下一页时等待结束，删除下架项，保留续页凭证直到读完', async () => {
  vi.useFakeTimers()
  const { reply } = mockHttp()
  const { state } = start()
  const other = { ...resource, id: 'other' }
  reply({ items: [resource, other], running: true, nextCursor: 'cursor', snapshot: 's' })
  await state.load(true)
  reply({ items: [], running: true, nextCursor: 'again' })
  await state.load()
  reply({ items: [other], running: false, removed: [resource.id], total: 2 })
  await vi.advanceTimersByTimeAsync(2500)
  expect(state.rows.value).toEqual([other])
  expect(state.cursor.value).toBe('again')
  reply({ items: [{ ...other, id: 'new' }], running: false, total: 2, typeCounts: { drive: 2 } })
  await state.load()
  expect(state.cursor.value).toBe('')
  expect(state.total.value).toBe(2)
})
test.each(['empty', 'removed', 'complete'])('结束时单盘列表按可见数据收尾 %s', async (kind) => {
  vi.useFakeTimers()
  const { reply } = mockHttp()
  const { state } = start()
  reply({ items: kind === 'empty' ? [] : [resource], running: true, nextCursor: 'more', snapshot: 's' })
  await state.load(true)
  const item = kind === 'complete' ? resource : { ...resource, id: 'new' }
  reply({
    items: [item],
    snapshot: 's',
    running: false,
    removed: kind === 'removed' ? [resource.id] : [],
    total: 1,
  })
  await vi.advanceTimersByTimeAsync(2500)
  expect(state.rows.value).toEqual([item])
  expect(state.cursor.value).toBe('')
})
test('隐藏时暂停，网络长时间异常停止进度请求，保留原数据', async () => {
  vi.useFakeTimers()
  const { reply, fetchMock } = mockHttp()
  const { state } = start()
  reply({ items: [resource], running: true, snapshot: 's' })
  await state.load(true)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(40000)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  hidden.mockReturnValue(false)
  reply({}, 503)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(3000)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.running.value).toBe(false)
  expect(state.rows.value).toEqual([resource])
})

test('最终分类全部下架时移除原预览，普通列表缺少总数时安全结束', async () => {
  vi.useFakeTimers()
  const { reply } = mockHttp()
  const { state } = start()
  for (const grouped of [true, false]) {
    reply({
      items: [resource],
      running: true,
      grouped,
      snapshot: 'task',
      nextCursor: grouped ? undefined : 'cursor',
    })
    await state.load(true)
    reply({ items: [], running: false, typeCounts: {} })
    await vi.advanceTimersByTimeAsync(2500)
    expect(state.rows.value).toHaveLength(grouped ? 0 : 1)
    expect(state.cursor.value).toBe('')
  }
})
test('取消在途进度请求触发网络拒绝后不再安排重试', async () => {
  vi.useFakeTimers()
  const { reply, fetchMock } = mockHttp()
  const { state } = start()
  reply({ items: [resource], running: true, snapshot: 'task' })
  await state.load(true)
  fetchMock.mockImplementationOnce(
    (_, init) =>
      new Promise((_, reject) => {
        init!.signal!.addEventListener('abort', () => reject(new Error('cancelled')))
      }),
  )
  await vi.advanceTimersByTimeAsync(2500)
  state.forget()
  await vi.advanceTimersByTimeAsync(5000)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test('续页先完成时移除已屏蔽项、同步统计并停止轮询', async () => {
  vi.useFakeTimers()
  const { reply, fetchMock } = mockHttp()
  const { state } = start()
  reply({ items: [resource], running: true, nextCursor: 'cursor', snapshot: 's' })
  await state.load(true)
  const added = { ...resource, id: 'added' }
  reply({ items: [added], running: false, removed: [resource.id], total: 1, typeCounts: { drive: 1 } })
  await state.load()
  await vi.advanceTimersByTimeAsync(5000)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.rows.value).toEqual([added])
  expect(state.typeCounts.value).toEqual({ drive: 1 })
  expect(state.running.value).toBe(false)
})

test.each(['complete', 'missing', 'more', 'timeout'])(
  '续页失败后仅在终态确认全部展示时移除错误 %s',
  async (kind) => {
    vi.useFakeTimers()
    vi.stubGlobal('EventSource', undefined)
    const { reply, fetchMock } = mockHttp()
    const { state } = start()
    const live = { snapshot: 'live', running: true, total: 1, typeCounts: { a: 1 } }
    reply({ ...live, items: [resource], nextCursor: 'c' })
    await state.load(true)
    if (kind === 'timeout') {
      fetchMock.mockImplementationOnce(
        (_, init) =>
          new Promise((_, reject) =>
            init!.signal!.addEventListener('abort', () => reject(new Error('aborted'))),
          ),
      )
      const pending = state.load()
      await vi.advanceTimersByTimeAsync(35000)
      await pending
    } else {
      reply({ message: '网络错误' }, 503)
      await state.load()
    }
    const before = state.error.value
    expect(before).toBeTruthy()
    const retry = kind === 'missing' || kind === 'more'
    reply({
      items: [resource],
      running: false,
      total: kind === 'missing' ? undefined : kind === 'more' ? 2 : 1,
    })
    await vi.advanceTimersByTimeAsync(2500)
    expect(state.error.value).toBe(retry ? before : '')
    expect(state.cursor.value).toBe(retry ? 'c' : '')
    expect(state.rows.value).toEqual([resource])
  },
)

test('已排队的轮询发出前到期，保留结果且不向服务器提交已过期的凭证', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', undefined)
  const { reply, fetchMock } = mockHttp()
  const { state } = start()
  reply({ items: [resource], running: true, snapshot: 's', remainingMs: 2500 })
  await state.load(true)
  await vi.advanceTimersByTimeAsync(5000)
  expect(fetchMock).toHaveBeenCalledOnce()
  expect(state.running.value).toBe(false)
  expect(state.rows.value).toEqual([resource])
  expect(state.error.value).toContain('过期')
})

test('轮询明确返回快照失效时保留已展示行并立即结束', async () => {
  vi.useFakeTimers()
  const { reply, fetchMock } = mockHttp()
  const { state } = start()
  reply({ items: [resource], running: true, snapshot: 's' })
  await state.load(true)
  reply({ code: 'CURSOR_INVALID', message: '已过期' }, 400)
  await vi.advanceTimersByTimeAsync(8000)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.rows.value).toEqual([resource])
  expect(state.running.value).toBe(false)
})

class Stream {
  static current: Stream
  onmessage!: (e: { data: string }) => void
  onerror!: () => void
  heartbeat!: () => void
  addEventListener(name: string, fn: () => void) {
    expect(name).toBe('heartbeat')
    this.heartbeat = fn
  }
  close = vi.fn()
  constructor(public url: string) {
    Stream.current = this
  }
  send(page: object) {
    this.onmessage({ data: JSON.stringify(page) })
  }
}

test.each(['same', 'order', 'drive'])(
  '多盘交错补齐按实际分组比较，保留盘序并识别盘内变化 %s',
  async (kind) => {
    vi.useFakeTimers()
    vi.stubGlobal('EventSource', Stream)
    const { reply } = mockHttp()
    const query = parseSearchQuery({ keyword: 'test' })
    const { state } = mountLogic(() => useSearchResults(query, ref(null), () => ['a', 'b']))
    const a = { ...resource, id: 'a1', type: 'a' }
    const b = { ...resource, id: 'b1', type: 'b' }
    const c = { ...resource, id: 'b2', type: 'b' }
    const p = { grouped: true, partial: true, running: true, snapshot: 'old', remainingMs: 300000 }
    reply({ ...p, items: [b], typeCounts: { b: 1 }, total: 1 })
    await state.load(true)
    Stream.current.send({ ...p, items: [a], typeCounts: { a: 1, b: 1 }, total: 2 })
    Stream.current.send({ ...p, items: [c], typeCounts: { a: 1, b: 2 }, total: 3 })
    expect(state.rows.value).toEqual([b, a, c])
    expect(state.groupOrder.value).toEqual(['b', 'a'])
    Stream.current.onerror()
    reply({ code: 'CURSOR_INVALID', message: '已过期' }, 400)
    await vi.advanceTimersByTimeAsync(1)
    const items =
      kind === 'same' ? [b, c, a] : kind === 'order' ? [c, b, a] : [b, c, { ...a, type: 'c' }]
    reply({
      ...p,
      items,
      snapshot: 'new',
      typeCounts: kind === 'drive' ? { b: 2, c: 1 } : { a: 1, b: 4 },
      total: kind === 'drive' ? 3 : 5,
    })
    await state.renew()
    expect(state.rows.value).toEqual([b, a, c])
    expect(state.groupOrder.value).toEqual(['b', 'a'])
    if (kind === 'same') {
      expect(state.refresh.state.value).toBeUndefined()
      expect(Stream.current.url).toContain('snapshot=new')
      expect(state.typeCounts.value).toEqual({ a: 1, b: 4 })
      expect(state.running.value).toBe(true)
    } else {
      expect(state.refresh.state.value).toBe('ready')
      expect(state.running.value).toBe(false)
    }
  },
)

test('再次触底仍过期只能手动重试，预取到手即过期不可应用', async () => {
  vi.useFakeTimers()
  const { reply, fetchMock, request } = mockHttp()
  const { state } = start()
  const p = { items: [resource], total: 2, remainingMs: 1, nextCursor: 'c', snapshot: 's' }
  reply(p)
  await state.load(true)
  await vi.advanceTimersByTimeAsync(2)
  reply({ ...p, snapshot: 'second' })
  await state.load()
  await vi.advanceTimersByTimeAsync(2)
  await state.load()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.cursor.value).toBe('')
  expect(state.error.value).toContain('过期')
  reply({ ...p, remainingMs: 0 })
  await state.renew()
  expect(state.refresh.state.value).toBe('failed')
  reply({ ...p, snapshot: 'third', remainingMs: 300000 })
  await state.refresh.apply()
  reply({ items: [{ ...resource, id: '2' }], total: 2, remainingMs: 299000 })
  await state.load()
  expect(request(4).path).toContain('cursor=c')
  expect(state.rows.value).toHaveLength(2)
})

test('分类进度失效后重试，预览一致就直接订阅新任务，数量变化静默更新', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', Stream)
  const { reply, request } = mockHttp()
  const { state } = start()
  const preview = {
    items: [resource],
    grouped: true,
    total: 1,
    typeCounts: { [resource.type]: 1 },
    running: true,
    remainingMs: 300000,
  }
  reply({ ...preview, snapshot: 'old' })
  await state.load(true)
  const previous = Stream.current
  previous.onerror()
  reply({ code: 'CURSOR_INVALID', message: '已过期' }, 400)
  await vi.advanceTimersByTimeAsync(1)
  expect(state.error.value).toBe('已过期')
  reply({ ...preview, snapshot: 'fresh' })
  await state.renew()
  expect(request(2).path).not.toMatch(/cursor=|snapshot=/)
  expect(state.refresh.state.value).toBeUndefined()
  expect(Stream.current.url).toContain('snapshot=fresh')
  expect(state.running.value).toBe(true)
  Stream.current.send({ ...preview, total: 3, typeCounts: { [resource.type]: 3 }, running: false })
  expect(state.total.value).toBe(3)
  expect(state.rows.value).toEqual([resource])
  expect(state.error.value).toBe('')
})

test('续页被拒后直接改排序，不再携带旧快照', async () => {
  const { reply, request } = mockHttp()
  const query = parseSearchQuery({ keyword: 'test', type: 'quark' })
  const { state } = mountLogic(() => useSearchResults(query, ref(null)))
  reply({ items: [resource], snapshot: 'old', nextCursor: 'bad', remainingMs: 300000 })
  await state.load(true)
  reply({ code: 'CURSOR_INVALID', message: '已过期' }, 400)
  await state.load()
  expect(state.rows.value).toEqual([resource])
  query.sort = 'relevance'
  reply({ items: [resource], snapshot: 'new', remainingMs: 300000 })
  await state.load(true, true)
  expect(request(2).path).not.toMatch(/cursor=|snapshot=/)
  expect(request(2).path).toContain('sort=relevance')
  expect(state.rows.value).toEqual([resource])
})

test('慢首屏消耗有效期，翻页和筛选在服务端截止点改用新查询', async () => {
  vi.useFakeTimers()
  const { reply, fetchMock, request } = mockHttp()
  const { state } = start()
  const pending = pendingResponse()
  fetchMock.mockReturnValueOnce(pending.promise)
  const first = state.load(true)
  const remainingMs = 280000
  await vi.advanceTimersByTimeAsync(20000)
  const page = { items: [resource], snapshot: 'old', nextCursor: 'c', remainingMs }
  pending.reply(page)
  await first
  await vi.advanceTimersByTimeAsync(279999)
  expect(state.expired()).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(state.expired()).toBe(true)
  reply({ ...page, snapshot: 'fresh', remainingMs: 500 })
  await state.load()
  expect(request(1).path).not.toMatch(/cursor=|snapshot=/)
  expect(state.expired()).toBe(false)
  await vi.advanceTimersByTimeAsync(500)
  reply({ ...page, remainingMs: 300000 })
  await state.load(true, true)
  expect(request(2).path).not.toMatch(/cursor=|snapshot=/)
})

test('SSE 多次更新统计，已有预览不移动，新盘依次追加，终态主动断开', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', Stream)
  const { reply, fetchMock } = mockHttp()
  const { state } = start()
  const first = { ...resource, type: 'b' }
  const next = { ...resource, id: 'two', type: 'a' }
  const p = {
    items: [first],
    grouped: true,
    running: true,
    snapshot: 'same',
    total: 1,
    typeCounts: { b: 1 },
  }
  reply(p)
  await state.load(true)
  const source = Stream.current
  expect(source.url).toContain('snapshot=same&poll=1')
  source.send({ ...p, items: [], total: undefined })
  expect(state.rows.value).toEqual([first])
  source.send({ ...p, items: [next], typeCounts: { a: 3, b: 5 }, total: 8 })
  expect(state.total.value).toBe(8)
  expect(state.rows.value).toEqual([first, next])
  source.send({ ...p, items: [], typeCounts: { a: 7, b: 9 }, total: 16 })
  expect(state.typeCounts.value).toEqual({ a: 7, b: 9 })
  expect(state.running.value).toBe(true)
  source.send({ ...p, items: [], running: false, total: 16, typeCounts: { a: 7, b: 9 } })
  expect(source.close).toHaveBeenCalledOnce()
  source.send(p)
  source.onerror()
  await vi.advanceTimersByTimeAsync(40000)
  expect(state.running.value).toBe(false)
  expect(state.total.value).toBe(16)
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
test('首帧后心跳续期，连接静默七秒切回原任务，已关闭的心跳不能续期', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', Stream)
  const { reply, request, fetchMock } = mockHttp()
  const { state } = start()
  const page = { items: [resource], running: true, total: 1, typeCounts: { a: 1 }, snapshot: 'keep' }
  reply(page)
  await state.load(true)
  const source = Stream.current
  source.send(page)
  for (let i = 0; i < 3; i++) {
    await vi.advanceTimersByTimeAsync(3000)
    source.heartbeat()
  }
  await vi.advanceTimersByTimeAsync(6999)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  reply({ ...page, running: false, total: 3 })
  await vi.advanceTimersByTimeAsync(10)
  expect(source.close).toHaveBeenCalledOnce()
  expect(request(1).path).toContain('snapshot=keep&poll=1')
  expect(state.total.value).toBe(3)
  source.heartbeat()
  await vi.advanceTimersByTimeAsync(8000)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
test('页面刚隐藏时断线，回到前台才继续轮询', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', Stream)
  const { reply, fetchMock } = mockHttp()
  const { state } = start()
  reply({ items: [resource], running: true, snapshot: 'same', total: 1 })
  await state.load(true)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  Stream.current.onerror()
  await vi.advanceTimersByTimeAsync(3000)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  hidden.mockReturnValue(false)
  reply({ items: [], running: false, total: 2 })
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(10)
  expect(state.total.value).toBe(2)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
test.each(['error', 'bad', 'parse', 'constructor', 'timeout'])(
  'SSE 异常后只轮询同一任务 %s',
  async (kind) => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'EventSource',
      kind === 'constructor'
        ? class {
            constructor() {
              throw Error('offline')
            }
          }
        : Stream,
    )
    const { reply, request, fetchMock } = mockHttp()
    const { state } = start()
    const p = { items: [resource], running: true, snapshot: 'same', total: 1 }
    reply(p)
    await state.load(true)
    reply({ ...p, items: [], running: false, total: 2 })
    if (kind === 'error') Stream.current.onerror()
    if (kind === 'bad') Stream.current.send({})
    if (kind === 'parse') Stream.current.onmessage({ data: 'invalid' })
    await vi.advanceTimersByTimeAsync(kind === 'timeout' ? 35001 : 10)
    expect(request(1).path).toContain('snapshot=same&poll=1')
    expect(state.running.value).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  },
)
test('单盘在运行中只更新统计，未结束时保留原游标', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', Stream)
  const { reply } = mockHttp()
  const { state } = start()
  reply({ items: [resource], running: true, snapshot: 's', nextCursor: 'next' })
  await state.load(true)
  Stream.current.send({
    items: [],
    total: 12,
    typeCounts: { a: 12 },
    running: true,
    removed: [resource.id],
  })
  expect(state.total.value).toBe(12)
  expect(state.rows.value).toHaveLength(0)
  expect(state.cursor.value).toBe('next')
  Stream.current.send({ items: [resource], total: 1, running: false })
  expect(state.rows.value).toEqual([resource])
})

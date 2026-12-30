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
  await state.load(true, true)
  expect(http.fetchMock).toHaveBeenCalledTimes(2)
  expect(state.rows.value).toEqual([resource])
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
  const page = { snapshot: 'first', items: [resource], nextCursor: 'c1' }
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
test('同轮筛选复用结果、分页带原游标，切换身份和主动重搜不复用旧快照', async () => {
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
  await state.load(true, true)
  expect(state.total.value).toBe(27)
  http.reply({ items: [resource] })
  await state.load()
  expect(http.request(2).path).toContain('cursor=c1')
  expect(http.request(2).path).not.toContain('snapshot')
  expect(state.total.value).toBe(27)
  query.range = 'day'
  const late = pendingResponse()
  http.fetchMock.mockReturnValueOnce(late.promise)
  const task = state.load(true, true)
  expect(state.typeCounts.value).toBeUndefined()
  expect(state.filtering.value).toBe(true)
  query.range = 'all'
  await state.load(true, true)
  late.reply({ ...page, total: 0 })
  await task
  expect(state.total.value).toBe(27)
  expect(state.filtering.value).toBe(false)
  for (let i = 0; i < 9; i++) {
    query.type = ['d' + i]
    http.reply(page)
    await state.load(true, true)
  }
  query.type = []
  http.reply(page)
  await state.load(true, true)
  expect(http.request(13).path).toContain('snapshot=s1')
  await vi.advanceTimersByTimeAsync(31000)
  http.reply({ ...page, snapshot: 's2' })
  await state.load(true, true)
  expect(http.request(14).path).toContain('snapshot=s1')
  http.reply(page)
  await state.load(true, true, true)
  expect(http.request(15).path).not.toContain('snapshot')
  http.reply(page)
  await state.load(true)
  expect(http.request(16).path).not.toContain('snapshot')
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

// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { useToolsCatalog } from '@/views/portal/tools/composables/useToolsCatalog'
import { useToolActions } from '@/views/portal/tools/composables/useToolActions'
import { useSessionStore } from '@/stores/session'
import { user } from '../../../../fixtures/portal'
import { mountLogic, setupWeb } from '../../../../setup'
import { mockHttp, pendingResponse } from '../../../../mocks/http'

setupWeb()
test('首屏预览未返回就进入分类，补取一次计数，迟到的预览不覆盖分类结果', async () => {
  vi.useFakeTimers()
  const http = mockHttp()
  const preview = pendingResponse()
  http.fetchMock.mockReturnValueOnce(preview.promise)
  const { state } = mountLogic(useToolsCatalog)
  await vi.advanceTimersByTimeAsync(1)
  http.reply({ items: [], groups: [{ category: 'design', total: 7 }] })
  http.reply({ items: [{ id: 'board' }] })
  state.category.value = 'design'
  await vi.advanceTimersByTimeAsync(5)
  preview.reply({ items: [], groups: [] })
  await vi.advanceTimersByTimeAsync(1)
  expect(http.request(1).path).toBe('/api/tools?preview=3')
  expect(state.navigation.value[0].count).toBe(7)
  expect(state.rows.value).toEqual([{ id: 'board' }])
  expect(http.fetchMock).toHaveBeenCalledTimes(3)
})
test('分组预览刷新失败清空卡片和计数，重试恢复相同分类', async () => {
  vi.useFakeTimers()
  const { reply, request } = mockHttp()
  const preview = {
    items: [{ id: 'board', category: 'design' }],
    groups: [{ category: 'design', total: 7 }],
  }
  reply(preview)
  const { state } = mountLogic(useToolsCatalog)
  await vi.advanceTimersByTimeAsync(1)
  expect(state.grouped.value).toBe(true)
  reply({ message: '服务暂时不可用' }, 503)
  state.refresh()
  await vi.advanceTimersByTimeAsync(1)
  expect(state.rows.value).toEqual([])
  expect(state.grouped.value).toBe(false)
  expect(state.navigation.value[0].count).toBeUndefined()
  expect(state.error.value).toBe('服务暂时不可用')
  reply(preview)
  await state.load()
  expect(request(2).path).toBe(request(0).path)
  expect(state.sections.value[0]).toMatchObject({ count: 7, items: preview.items })
  expect(state.error.value).toBe('')
})
test('发布后快速换词仍能收到分类总数，且不额外重查计数', async () => {
  vi.useFakeTimers()
  const session = useSessionStore()
  const { reply, fetchMock } = mockHttp()
  reply({ items: [], groups: [] })
  const { state } = mountLogic(useToolsCatalog)
  await vi.advanceTimersByTimeAsync(1)
  reply({ items: [] })
  state.keyword.value = '画'
  await vi.advanceTimersByTimeAsync(205)
  const counts = pendingResponse()
  fetchMock.mockReturnValueOnce(counts.promise)
  reply({ items: [] })
  session.catalogRevision++
  await vi.advanceTimersByTimeAsync(1)
  reply({ items: [{ id: 'board' }] })
  state.keyword.value = '画板'
  await vi.advanceTimersByTimeAsync(205)
  counts.reply({ items: [], groups: [{ category: 'design', total: 7 }] })
  await vi.advanceTimersByTimeAsync(1)
  expect(state.navigation.value[0].count).toBe(7)
  expect(state.rows.value).toEqual([{ id: 'board' }])
  expect(fetchMock).toHaveBeenCalledTimes(5)
})
test('工具列表逐条去重，循环游标停止续页，换条件后可重新使用相同游标', async () => {
  vi.useFakeTimers()
  const { reply, fetchMock } = mockHttp()
  const a = { id: 'a' }
  const b = { id: 'b' }
  reply({ items: [a, a], nextCursor: 'p1' })
  const { state } = mountLogic(useToolsCatalog)
  await vi.advanceTimersByTimeAsync(1)
  expect(state.rows.value).toEqual([a])
  reply({ items: [a, b, b], nextCursor: 'p2' })
  await state.load()
  reply({ items: [b], nextCursor: 'p1' })
  await state.load()
  expect(state.rows.value).toEqual([a, b])
  expect(state.cursor.value).toBe('')
  expect(state.warning.value).toBe('仅显示部分结果')
  await state.load()
  expect(fetchMock).toHaveBeenCalledTimes(3)
  reply({ items: [b], nextCursor: 'p1' })
  state.category.value = 'text'
  await vi.advanceTimersByTimeAsync(1)
  expect(state.rows.value).toEqual([b])
  expect(state.cursor.value).toBe('p1')
  expect(state.warning.value).toBe('')
})
test('登录收藏和个人中心取消均优先于迟到的工具列表，不重复查询或污染下一轮', async () => {
  vi.useFakeTimers()
  const session = useSessionStore()
  session.user = user
  const { fetchMock, reply } = mockHttp()
  const delayed = pendingResponse()
  fetchMock.mockReturnValueOnce(delayed.promise)
  const { state } = mountLogic(() => ({ ...useToolsCatalog(), ...useToolActions() }))
  await vi.advanceTimersByTimeAsync(1)
  reply({})
  await state.favorite('a', true)
  session.favoriteChange = { id: 'b', favorite: false }
  const items = [
    { id: 'a', isFavorite: false },
    { id: 'b', isFavorite: true },
  ]
  delayed.reply({ items })
  await vi.advanceTimersByTimeAsync(1)
  expect(state.rows.value.map((t) => t.isFavorite)).toEqual([true, false])
  expect(fetchMock).toHaveBeenCalledTimes(2)
  session.favoriteChange = { id: 'b', favorite: true }
  expect(state.rows.value[1].isFavorite).toBe(true)
  reply({ items })
  state.refresh()
  await vi.advanceTimersByTimeAsync(1)
  expect(state.rows.value).toEqual(items)
  session.user = undefined
  await vi.advanceTimersByTimeAsync(1)
  expect(state.rows.value).toEqual([])
})
test.each([200, 503])(
  '快速换分类取消旧请求，分页失败后重试保留列表和部分结果提示 (%i)',
  async (httpStatus) => {
    vi.useFakeTimers()
    const { reply, request, fetchMock } = mockHttp()
    const slow = pendingResponse()
    fetchMock.mockReturnValueOnce(slow.promise)
    const { state } = mountLogic(useToolsCatalog)
    expect(state.categories.value).toEqual([{ code: '', label: '全部' }])
    await vi.advanceTimersByTimeAsync(200)
    await state.load()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    state.keyword.value = '图'
    state.category.value = 'pic'
    reply({ items: [], groups: [{ category: 'pic', total: 2 }] })
    const tool = { id: 'draw', name: '绘图', url: 'https://example.test', description: '测试' }
    reply({ items: [tool], partial: true, nextCursor: 'next' })
    await vi.advanceTimersByTimeAsync(200)
    slow.reply({ items: [] }, httpStatus)
    await vi.advanceTimersByTimeAsync(1)
    expect(request(0).signal?.aborted).toBe(true)
    expect(state.error.value).toBe('')
    expect(state.rows.value).toEqual([tool])
    reply({ message: '请重试' }, 503)
    await state.load()
    expect(state.error.value).toBe('请重试')
    reply({ items: [tool, { ...tool, id: 'edit', name: '修图' }] })
    await state.load()
    expect(request(3).path).toBe(request(4).path)
    expect(state.rows.value).toHaveLength(2)
    expect(state.warning.value).toBe('仅显示部分结果')
  },
)
test('取消慢分页后原来的延时加载提示不会出现在新结果上', async () => {
  vi.useFakeTimers()
  const { reply, fetchMock } = mockHttp()
  reply({ items: [{ id: 'a' }], nextCursor: 'more' })
  const { state } = mountLogic(useToolsCatalog)
  await vi.advanceTimersByTimeAsync(1)
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const old = state.load()
  reply({ items: [{ id: 'b' }] })
  state.category.value = 'pic'
  await vi.advanceTimersByTimeAsync(251)
  expect(state.showProgress.value).toBe(false)
  slow.reply({ items: [{ id: 'c' }] })
  await old
  expect(state.rows.value).toEqual([{ id: 'b' }])
})
test('过期游标清空旧页，重试时仅携带筛选条件', async () => {
  vi.useFakeTimers()
  const { reply, request, fetchMock } = mockHttp()
  reply({ items: [{}], nextCursor: 'old' })
  const { state } = mountLogic(useToolsCatalog)
  state.toggleTag('tag')
  state.toggleTag('a&b')
  await vi.advanceTimersByTimeAsync(200)
  reply({ code: 'CURSOR_INVALID' }, 400)
  await state.load()
  expect(state.rows.value).toEqual([])
  reply({ items: [] })
  await state.load()
  expect(request(2).path).toBe('/api/tools?tag=tag&tag=a%26b')
  const refresh = pendingResponse()
  fetchMock.mockReturnValueOnce(refresh.promise)
  state.refresh()
  await vi.advanceTimersByTimeAsync(1)
  expect(request(3).path).toBe('/api/tools?tag=tag&tag=a%26b')
  expect(state.loading.value).toBe(true)
  refresh.reply({ items: [] })
  await vi.advanceTimersByTimeAsync(1)
  expect(state.loading.value).toBe(false)
})

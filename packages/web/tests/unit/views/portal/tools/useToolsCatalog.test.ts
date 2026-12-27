// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { useToolsCatalog } from '@/views/portal/tools/composables/useToolsCatalog'
import { useToolActions } from '@/views/portal/tools/composables/useToolActions'
import { useSessionStore } from '@/stores/session'
import { user } from '../../../../fixtures/portal'
import { mountLogic, setupWeb } from '../../../../setup'
import { mockHttp, pendingResponse } from '../../../../mocks/http'

setupWeb()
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
    expect(request(2).path).toBe(request(3).path)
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

// @vitest-environment jsdom
import { test, expect, vi } from 'vitest'
import { useToolsCatalog } from '@/views/portal/tools/composables/useToolsCatalog'
import { mountLogic, setupWeb } from '../../../../setup'
import { mockHttp, pendingResponse } from '../../../../mocks/http'

setupWeb()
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
    const tool = { name: '绘图', url: 'https://example.test', description: '测试' }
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
    reply({ items: [{ ...tool, name: '修图' }] })
    await state.load()
    expect(request(2).path).toBe(request(3).path)
    expect(state.rows.value).toHaveLength(2)
    expect(state.warning.value).toBe('仅显示部分结果')
  },
)
test('过期游标清空旧页，重试时仅携带筛选条件', async () => {
  vi.useFakeTimers()
  const { reply, request, fetchMock } = mockHttp()
  reply({ items: [{}], nextCursor: 'old' })
  const { state } = mountLogic(useToolsCatalog)
  state.tag.value = 'tag'
  await vi.advanceTimersByTimeAsync(200)
  reply({ code: 'CURSOR_INVALID' }, 400)
  await state.load()
  expect(state.rows.value).toEqual([])
  reply({ items: [] })
  await state.load()
  expect(request(2).path).toBe('/api/tools?tag=tag')
  const refresh = pendingResponse()
  fetchMock.mockReturnValueOnce(refresh.promise)
  state.refresh()
  await vi.advanceTimersByTimeAsync(1)
  expect(request(3).path).toBe('/api/tools?tag=tag')
  expect(state.loading.value).toBe(true)
  refresh.reply({ items: [] })
  await vi.advanceTimersByTimeAsync(1)
  expect(state.loading.value).toBe(false)
})

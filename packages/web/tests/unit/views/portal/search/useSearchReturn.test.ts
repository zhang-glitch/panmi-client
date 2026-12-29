// @vitest-environment jsdom
import { ref } from 'vue'
import { expect, test, vi } from 'vitest'
import { mountLogic, setupWeb } from '../../../../setup'
import { mockHttp, pendingResponse } from '../../../../mocks/http'
import { resource } from '../../../../fixtures/portal'
import { parseSearchQuery } from '@/views/portal/search/query'
import { useSearchResults } from '@/views/portal/search/composables/useSearchResults'
import { useSearchReturn } from '@/views/portal/search/composables/useSearchReturn'

setupWeb()
test('屏宽变化只校正仍在视口的焦点，滚走、失焦或离开列表不抢位置', () => {
  const state = start()
  const button = document.createElement('button')
  document.body.append(button)
  button.scrollIntoView = vi.fn()
  button.getBoundingClientRect = () => new DOMRect(0, 1000, 200, 48)
  const resize = (width: number) => {
    vi.stubGlobal('innerWidth', width)
    window.dispatchEvent(new Event('resize'))
  }
  const event = { target: button } as unknown as FocusEvent
  vi.stubGlobal('IntersectionObserver', undefined)
  state.trackFocus(event)
  resize(800)
  let update!: (entries: { isIntersecting: boolean }[]) => void
  const disconnect = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(fn: typeof update) {
        update = fn
      }
      observe() {}
      disconnect = disconnect
    },
  )
  button.focus()
  state.trackFocus(event)
  resize(800)
  resize(320)
  expect(button.scrollIntoView).toHaveBeenCalledOnce()
  update([{ isIntersecting: false }])
  resize(980)
  state.releaseFocus()
  update([{ isIntersecting: true }])
  resize(375)
  expect(button.scrollIntoView).toHaveBeenCalledOnce()
  expect(disconnect).toHaveBeenCalledOnce()
  button.remove()
})
function start() {
  history.replaceState({ position: 3 }, '')
  return mountLogic(() => {
    const results = useSearchResults(parseSearchQuery({ keyword: '图' }), ref(null))
    return { ...results, ...useSearchReturn(results) }
  }).state
}
test.each([50, 200, 900])('缓存失效后重查到原批次，仅在按钮被遮挡时滚动居中 %i', async (top) => {
  const state = start()
  state.pages.value = [[resource, resource]]
  state.remember(resource.id)
  const { reply, request } = mockHttp()
  reply({ items: [{ ...resource, id: 'other' }], nextCursor: 'next' })
  reply({ items: [resource] })
  const button = document.createElement('button')
  button.className = 'detail'
  button.id = 'search-result-' + resource.id
  button.getBoundingClientRect = () => new DOMRect(0, top, 80, 30)
  button.scrollIntoView = vi.fn()
  const toolbar = document.createElement('div')
  toolbar.className = 'search-toolbar'
  toolbar.getBoundingClientRect = () => new DOMRect(0, 0, 320, 150)
  document.body.append(toolbar)
  document.body.append(button)
  vi.stubGlobal('scrollTo', vi.fn())
  await state.restore(true)
  expect(request(1).path).toContain('cursor=next')
  expect(document.activeElement).toBe(button)
  expect(button.scrollIntoView).toHaveBeenCalledTimes(top === 200 ? 0 : 1)
  expect(history.state).toEqual({ position: 3, searchAnchor: null })
  toolbar.remove()
  button.remove()
})
test('整页刷新后若目标已提前出现，不重放其余分页', async () => {
  const state = start()
  state.pages.value = [Array(400).fill(resource)]
  state.remember(resource.id)
  const { reply, fetchMock } = mockHttp()
  reply({ items: [resource], nextCursor: 'next' })
  await state.restore(true)
  expect(fetchMock).toHaveBeenCalledOnce()
  expect(state.cursor.value).toBe('next')
})

test('返回复用同一身份的原列表，更新期间阻止重复请求和旧游标续页', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('scrollTo', vi.fn())
  const state = start()
  const { reply, fetchMock, request } = mockHttp()
  reply({ items: [resource], nextCursor: 'old' })
  await state.restore(false)
  state.remember(resource.id)
  await state.restore(false)
  expect(fetchMock).toHaveBeenCalledOnce()
  const button = document.createElement('button')
  button.id = 'search-result-' + resource.id
  const bounds = vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 300, 80, 32))
  document.body.append(button)
  state.remember(resource.id)
  bounds.mockReturnValue(new DOMRect(0, 375, 80, 32))
  const wait = pendingResponse()
  fetchMock.mockReturnValueOnce(wait.promise)
  await vi.advanceTimersByTimeAsync(300001)
  await state.restore(false)
  expect(state.refresh.state.value).toBe('checking')
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 75)
  expect(document.activeElement).toBe(button)
  button.remove()
  await state.renew()
  await state.load()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(request(1).path).not.toContain('cursor=')
  expect(state.cursor.value).toBe('old')
  await vi.advanceTimersByTimeAsync(35000)
  expect(request(1).signal?.aborted).toBe(true)
  wait.reply({ message: '超时' }, 503)
  await vi.waitFor(() => expect(state.refresh.state.value).toBe('failed'))
  expect(state.rows.value).toEqual([resource])
  const next = { ...resource, id: 'fresh' }
  reply({ items: [next], nextCursor: 'new' })
  await state.refresh.apply()
  expect(state.refresh.state.value).toBe('ready')
  expect(state.rows.value).toEqual([resource])
  await state.restore(false)
  expect(fetchMock).toHaveBeenCalledTimes(3)
  await vi.advanceTimersByTimeAsync(300001)
  reply({ items: [next], nextCursor: 'latest' })
  await state.refresh.apply()
  expect(state.rows.value).toEqual([resource])
  state.refresh.apply()
  expect(state.rows.value).toEqual([next])
  expect(state.cursor.value).toBe('latest')
  expect(state.expired()).toBe(false)
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)
})

test.each([200, 503])('换词后旧首页响应 %i 不影响新结果', async (status) => {
  const state = start()
  const { fetchMock, reply, request } = mockHttp()
  const pending = pendingResponse()
  fetchMock.mockReturnValueOnce(pending.promise)
  const task = state.renew()
  reply({ items: [resource] })
  await state.load(true)
  expect(request(0).signal?.aborted).toBe(true)
  pending.reply({ items: [] }, status)
  await task
  expect(state.refresh.state.value).toBeUndefined()
  expect(state.rows.value).toEqual([resource])
})

test('同一详情反复前进再后退复用定位，离开这组导航后不再复用', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  const state = start()
  const { reply, fetchMock } = mockHttp()
  reply({ items: [resource] })
  await state.load(true)
  const button = document.createElement('button')
  button.id = 'search-result-' + resource.id
  button.getBoundingClientRect = () => new DOMRect(0, 250, 80, 30)
  document.body.append(button)
  history.replaceState({ forward: '/resource/' + resource.id }, '')
  state.remember(resource.id)
  await state.restore(false)
  button.blur()
  await state.restore(false)
  expect(document.activeElement).toBe(button)
  button.blur()
  history.replaceState({ forward: '/tools' }, '')
  await state.restore(false)
  expect(document.activeElement).toBe(document.body)
  expect(fetchMock).toHaveBeenCalledOnce()
  button.remove()
})

test('多页返回首页相同时保留所有批次及末页游标，标题或结果范围变化才提示', async () => {
  const state = start()
  const { reply, request } = mockHttp()
  reply({ items: [resource], nextCursor: 'second' })
  reply({ items: [{ ...resource, id: 'b' }], nextCursor: 'third' })
  await state.load(true)
  await state.load()
  const original = state.pages.value
  reply({ items: [resource], nextCursor: 'other-second' })
  await state.renew()
  expect(state.refresh.state.value).toBeUndefined()
  expect(state.pages.value).toBe(original)
  expect(state.expired()).toBe(false)
  reply({ items: [{ ...resource, id: 'c' }] })
  await state.load()
  expect(request(3).path).toContain('cursor=third')
  reply({ items: [resource] })
  await state.renew()
  expect(state.refresh.state.value).toBe('ready')
  state.refresh.stop()
  reply({ items: [{ ...resource, title: '更正后的标题' }], nextCursor: 'next' })
  await state.renew()
  expect(state.refresh.state.value).toBe('ready')
  expect(state.rows.value).toHaveLength(3)
})

test('部分来源为空时保留列表，补搜确认可用后才可切换', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  const state = start()
  const { reply, request } = mockHttp()
  reply({ items: [resource] })
  await state.load(true)
  const incomplete = { items: [], partial: true, supplement: 'ticket' }
  reply(incomplete)
  reply({ items: [] })
  await state.renew()
  expect(request(2).path).toContain('supplement=ticket')
  expect(state.refresh.state.value).toBe('failed')
  expect(state.rows.value).toEqual([resource])
  reply(incomplete)
  reply({ items: [], added: 1, updateCursor: 'update' })
  const latest = { ...resource, id: 'new' }
  reply({ items: [latest], partial: true })
  await state.refresh.apply()
  expect(request(5).path).toContain('cursor=update')
  expect(state.refresh.state.value).toBe('ready')
  expect(state.rows.value).toEqual([resource])
  state.refresh.apply()
  expect(state.rows.value).toEqual([latest])
  reply({ items: [], partial: false })
  await state.renew()
  expect(state.refresh.state.value).toBe('ready')
  state.refresh.apply()
  expect(state.rows.value).toHaveLength(0)
})

test('单页同内容静默续期，后续返回不重复检查，增加下一页时才提示', async () => {
  const state = start()
  const { reply, fetchMock } = mockHttp()
  reply({ items: [resource] })
  await state.load(true)
  reply({ items: [{ ...resource, isUnlocked: true }] })
  await state.renew()
  await state.restore(false)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.rows.value[0].isUnlocked).toBe(true)
  expect(state.refresh.state.value).toBeUndefined()
  reply({ items: [resource], nextCursor: 'more' })
  await state.renew()
  expect(state.refresh.state.value).toBe('ready')
})
test('停止重复游标，离开页面不恢复过期焦点', async () => {
  const state = start()
  state.pages.value = [[resource, resource]]
  state.remember(resource.id)
  const { reply, fetchMock } = mockHttp()
  reply({ items: [], nextCursor: 'bad' })
  reply({ items: [], nextCursor: 'bad' })
  await state.restore(true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  state.remember(resource.id)
  const pending = pendingResponse()
  fetchMock.mockReturnValueOnce(pending.promise)
  const old = state.restore(true)
  state.cancel()
  pending.reply({ items: [resource] })
  await old
  expect(history.state.searchAnchor.id).toBe(resource.id)
})
test('返回时补页遇到临时错误，保留首批和原游标，不再自动请求', async () => {
  const state = start()
  state.pages.value = [[resource, resource]]
  state.remember(resource.id)
  const { reply, fetchMock } = mockHttp()
  reply({ items: [{ ...resource, id: 'other' }], nextCursor: 'next' })
  reply({ message: '暂时不可用' }, 503)
  await state.restore(true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.rows.value.map((row) => row.id)).toEqual(['other'])
  expect(state.error.value).toContain('暂时不可用')
  expect(state.cursor.value).toBe('next')
  expect(history.state.searchAnchor).toBeNull()
})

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
  button.getBoundingClientRect = () => new DOMRect(0, 200, 200, 48)
  resize(375)
  expect(button.scrollIntoView).toHaveBeenCalledOnce()
  button.getBoundingClientRect = () => new DOMRect(0, 1000, 200, 48)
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
  reply({ items: [resource], remainingMs: 300000, nextCursor: 'old' })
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
  reply({ items: [next], remainingMs: 300000, nextCursor: 'new' })
  await state.refresh.apply()
  expect(state.refresh.state.value).toBe('ready')
  expect(state.rows.value).toEqual([resource])
  await state.restore(false)
  expect(fetchMock).toHaveBeenCalledTimes(3)
  await vi.advanceTimersByTimeAsync(300001)
  reply({ items: [next], remainingMs: 300000, nextCursor: 'latest' })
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

test('多页列表的末页凭证到期时保留位置，新首页只能用于从头浏览', async () => {
  vi.useFakeTimers()
  const state = start()
  const { reply, fetchMock } = mockHttp()
  const remainingMs = 1000
  const first = { items: [resource], snapshot: 'old', nextCursor: 'next', remainingMs }
  reply(first)
  reply({ ...first, items: [{ ...resource, id: 'b' }], nextCursor: 'third' })
  await state.load(true)
  await state.load()
  await vi.advanceTimersByTimeAsync(1000)
  reply({ ...first, snapshot: 'new', nextCursor: 'new-next', remainingMs: 300000 })
  await state.restore(false)
  await vi.waitFor(() => expect(state.refresh.state.value).toBe('restart'))
  expect(state.rows.value).toHaveLength(2)
  await state.load()
  expect(fetchMock).toHaveBeenCalledTimes(3)
  vi.stubGlobal('scrollTo', vi.fn())
  await state.refresh.apply()
  expect(state.cursor.value).toBe('new-next')
  expect(state.rows.value).toHaveLength(1)
})

test('部分来源为空时保留列表，重新获取成功后才可切换', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  const state = start()
  const { reply, request } = mockHttp()
  reply({ items: [resource] })
  await state.load(true)
  reply({ items: [], partial: true })
  await state.renew()
  expect(state.refresh.state.value).toBe('failed')
  expect(state.rows.value).toEqual([resource])
  const latest = { ...resource, id: 'new' }
  reply({ items: [latest], partial: true })
  await state.refresh.apply()
  expect(request(2).path).not.toContain('cursor=')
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
test.each([true, false])('恢复浏览位置遇到运行中空页先等进度，离开时取消 %s', async (cancel) => {
  vi.useFakeTimers()
  vi.stubGlobal('EventSource', undefined)
  const state = start()
  state.pages.value = [[resource, resource]]
  state.remember(resource.id)
  const { reply, request, fetchMock } = mockHttp()
  const live = { snapshot: 'same', running: true, total: 1, typeCounts: { a: 1 } }
  reply({ ...live, items: [{ ...resource, id: 'first' }], nextCursor: 'one' })
  reply({ ...live, items: [], nextCursor: 'two' })
  const restore = state.restore(true)
  await vi.advanceTimersByTimeAsync(1)
  expect(state.waiting.value).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  reply({ ...live, items: [] })
  await vi.advanceTimersByTimeAsync(2500)
  expect(request(2).path).toContain('poll=1')
  expect(fetchMock).toHaveBeenCalledTimes(3)
  if (cancel) state.cancel()
  reply({ ...live, items: [], total: 2, typeCounts: { a: 2 } })
  reply({ items: [resource], running: false, total: 2 })
  await vi.advanceTimersByTimeAsync(2500)
  await restore
  expect(fetchMock).toHaveBeenCalledTimes(cancel ? 4 : 5)
  if (!cancel) {
    expect(request(4).path).toContain('cursor=two')
    expect(state.rows.value).toHaveLength(2)
  }
})
test.each(['input', 'scroll', 'wheel', 'keydown', 'pointerdown', 'touchmove', 'click'])(
  '等待恢复时用户 %s 取消定位，搜索继续补齐',
  async (event) => {
    vi.useFakeTimers()
    vi.stubGlobal('EventSource', undefined)
    vi.stubGlobal('scrollTo', vi.fn())
    const state = start()
    state.pages.value = [[resource, resource]]
    state.remember(resource.id)
    const { reply, fetchMock } = mockHttp()
    const live = { snapshot: 'task', running: true, total: 1, typeCounts: { a: 1 } }
    reply({ ...live, items: [{ ...resource, id: 'other' }], nextCursor: 'one' })
    reply({ ...live, items: [], nextCursor: 'two' })
    const restore = state.restore(true)
    window.dispatchEvent(new Event('scroll'))
    await vi.advanceTimersByTimeAsync(1)
    expect(state.waiting.value).toBe(true)
    const input = document.createElement('input')
    const button = document.createElement('button')
    button.id = 'search-result-' + resource.id
    document.body.append(input, button)
    input.focus()
    const target = event === 'scroll' ? window : input
    target.dispatchEvent(new Event(event, { bubbles: true }))
    await restore
    expect(history.state.searchAnchor).toBeNull()
    reply({ items: [resource], running: false, total: 2, typeCounts: { a: 2 } })
    await vi.advanceTimersByTimeAsync(2500)
    expect(state.total.value).toBe(2)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(document.activeElement).toBe(input)
    expect(window.scrollTo).not.toHaveBeenCalled()
    expect(state.cursor.value).toBe('two')
    input.remove()
    button.remove()
  },
)

test.each([true, false])(
  '定位期间切后台再返回，过期或超时均停止自动续读，明确失效 %s',
  async (invalid) => {
    vi.useFakeTimers()
    vi.stubGlobal('EventSource', undefined)
    const state = start()
    state.pages.value = [[resource, resource]]
    state.remember(resource.id)
    const { reply, request, fetchMock } = mockHttp()
    const live = { snapshot: 's', running: true, total: 1, typeCounts: { a: 1 } }
    reply({ ...live, items: [{ ...resource, id: 'other' }], nextCursor: 'one' })
    reply({ ...live, items: [], nextCursor: 'two' })
    const pending = state.restore(true)
    await vi.advanceTimersByTimeAsync(1)
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(40000)
    hidden.mockReturnValue(false)
    if (invalid) reply({ code: 'CURSOR_INVALID', message: '搜索结果过期' }, 400)
    else reply({}, 503)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(10000)
    await pending
    expect(request(2).path).toContain('poll=1')
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(state.running.value).toBe(false)
    expect(state.cursor.value).toBe(invalid ? '' : 'two')
    expect(state.rows.value).toHaveLength(1)
    reply({ items: [resource], running: false })
    if (invalid) {
      expect(state.error.value).toContain('过期')
      await state.load(true, true)
      expect(request(3).path).not.toMatch(/cursor=|snapshot=/)
    } else {
      await state.load()
      expect(request(3).path).toContain('cursor=two')
    }
  },
)

test('切后台期间凭证已到期，返回不再发出进度请求', async () => {
  vi.useFakeTimers()
  const { reply, fetchMock } = mockHttp()
  const state = start()
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  reply({
    items: [resource],
    snapshot: 'old',
    remainingMs: 1000,
    running: true,
    nextCursor: 'c',
  })
  await state.load(true)
  await vi.advanceTimersByTimeAsync(1000)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(3000)
  expect(fetchMock).toHaveBeenCalledOnce()
  expect(state.running.value).toBe(false)
  expect(state.cursor.value).toBe('')
  expect(state.error.value).toContain('过期')
})

test('恢复目标已在第二页时停止，即使第一页有下架，失效游标也只允许重开', async () => {
  const state = start()
  state.pages.value = [Array(5).fill(resource)]
  state.remember(resource.id)
  const { reply, fetchMock } = mockHttp()
  const first = { ...resource, id: 'first' }
  reply({ items: [first, { ...resource, id: 'hidden' }], nextCursor: 'one' })
  reply({ items: [resource], removed: ['hidden'], nextCursor: 'two' })
  await state.restore(true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(state.rows.value).toEqual([first, resource])
  reply({ code: 'CURSOR_INVALID', message: '已过期' }, 400)
  await state.load()
  reply({ items: [first], nextCursor: 'new' })
  await state.renew()
  expect(state.refresh.state.value).toBe('restart')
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

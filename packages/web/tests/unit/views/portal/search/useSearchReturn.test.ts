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
function start() {
  history.replaceState({ position: 3 }, '')
  return mountLogic(() => {
    const results = useSearchResults(parseSearchQuery({ keyword: '图' }), ref(null))
    return { ...results, ...useSearchReturn(results) }
  }).state
}
test.each([50, 200, 900])('缓存失效后重查到原批次，仅在按钮被遮挡时滚动居中 %i', async (top) => {
  const state = start()
  state.rows.value = [resource, resource]
  state.remember(resource.id)
  const { reply, request } = mockHttp()
  reply({ items: [{ ...resource, id: 'other' }], nextCursor: 'next' })
  reply({ items: [resource] })
  const button = document.createElement('button')
  button.className = 'detail'
  button.dataset.resource = resource.id
  button.getBoundingClientRect = () => new DOMRect(0, top, 80, 30)
  button.scrollIntoView = vi.fn()
  document.body.append(button)
  vi.stubGlobal('scrollTo', vi.fn())
  await state.restore(false)
  expect(request(1).path).toContain('cursor=next')
  expect(document.activeElement).toBe(button)
  expect(button.scrollIntoView).toHaveBeenCalledTimes(top === 200 ? 0 : 1)
  expect(history.state).toEqual({ position: 3, searchAnchor: null })
  button.remove()
})
test('停止重复游标，离开页面不恢复过期焦点', async () => {
  const state = start()
  state.rows.value = [resource, resource]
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

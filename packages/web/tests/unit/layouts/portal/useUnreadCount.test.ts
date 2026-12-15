// @vitest-environment jsdom
import { test, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useUnreadCount } from '@/layouts/portal/composables/useUnreadCount'
import { useSessionStore } from '@/stores/session'
import { mountLogic, setupWeb } from '../../../setup'
import { mockHttp, pendingResponse } from '../../../mocks/http'
import { user } from '../../../fixtures/portal'

setupWeb()
test('进入门户前已登录时立即取数，切换账户后丢弃旧响应，退出布局后停止监听', async () => {
  const session = useSessionStore()
  session.user = user
  const { fetchMock, reply } = mockHttp()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const { state, unmount } = mountLogic(useUnreadCount)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  reply({ count: 7 })
  session.user = { ...user, id: 'another' }
  await flushPromises()
  expect(state.unread.value).toBe(7)
  slow.reply({ count: 3 })
  await flushPromises()
  expect(state.unread.value).toBe(7)
  unmount()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

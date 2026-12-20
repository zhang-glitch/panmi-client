// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils'
import { test, expect, vi } from 'vitest'
import { useHomeNotice } from '@/views/portal/home/useHomeNotice'
import { useSessionStore } from '@/stores/session'
import { setupWeb, mountLogic } from '../../setup'
import { mockHttp, pendingResponse } from '../../mocks/http'
import { user } from '../../fixtures/portal'

setupWeb()
const notice = { id: 'b', publishedAt: '2026-12-20T09:00:00.000Z', title: '公告', body: '内容' }
const newer = { ...notice, id: 'a', publishedAt: '2026-12-20T09:10:00.000Z' }

test('游客关闭后不重复提醒，前台轮询只展示更新的首发公告，离开首页停止轮询', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  const { reply, fetchMock } = mockHttp()
  reply({ notice })
  const { state, unmount } = mountLogic(useHomeNotice)
  await flushPromises()
  expect(state.notice.value?.id).toBe('b')
  state.close()
  expect(state.notice.value).toBeUndefined()
  reply({ notice: { ...notice, title: '编辑标题' } })
  await vi.advanceTimersByTimeAsync(30000)
  expect(state.notice.value).toBeUndefined()
  reply({ notice: newer })
  await vi.advanceTimersByTimeAsync(30000)
  expect(state.notice.value?.id).toBe('a')
  reply({ notice: null })
  await vi.advanceTimersByTimeAsync(30000)
  expect(state.notice.value).toBeUndefined()
  unmount()
  await vi.advanceTimersByTimeAsync(60000)
  expect(fetchMock).toHaveBeenCalledTimes(4)
})

test('登录用户关闭后同步到账号。切换用户不继承本地记录，过期请求不覆盖当前用户', async () => {
  const { reply, fetchMock, request } = mockHttp()
  const session = useSessionStore()
  session.user = user
  reply({ notice })
  const { state } = mountLogic(useHomeNotice)
  await flushPromises()
  reply({ ok: true })
  state.close()
  expect(request(1)).toMatchObject({ path: '/api/notices/b/dismiss', method: 'PUT' })
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  document.dispatchEvent(new Event('visibilitychange'))
  reply({ notice })
  session.user = { ...user, id: 'another' }
  await flushPromises()
  slow.reply({ notice: newer })
  await flushPromises()
  expect(state.notice.value?.id).toBe('b')
})

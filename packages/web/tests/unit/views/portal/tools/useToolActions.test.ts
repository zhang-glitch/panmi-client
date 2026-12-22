// @vitest-environment jsdom
import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { test, expect } from 'vitest'
import { useToolActions } from '@/views/portal/tools/composables/useToolActions'
import { useSessionStore } from '@/stores/session'
import { mountLogic, setupWeb } from '../../../../setup'
import { mockHttp, pendingResponse } from '../../../../mocks/http'
import { user } from '../../../../fixtures/portal'
setupWeb()
test('取消登录不恢复，确认后仅恢复本次投稿或收藏，过期重新登录', async () => {
  const { reply, request } = mockHttp()
  const session = useSessionStore()
  const { state } = mountLogic(useToolActions)
  state.submit()
  await nextTick()
  session.login = false
  await nextTick()
  expect(state.submitting.value).toBe(false)
  state.submit()
  await nextTick()
  session.user = user
  await nextTick()
  session.login = false
  await nextTick()
  expect(state.submitting.value).toBe(true)
  session.user = undefined
  await state.favorite('x', true)
  reply({})
  session.user = user
  session.login = false
  await flushPromises()
  expect(request(0).method).toBe('PUT')
  expect(session.favoriteChange).toEqual({ id: 'x', favorite: true })
  state.submit()
  expect(state.submitting.value).toBe(true)
  reply({}, 401)
  await state.favorite('x', true)
  expect(session.login).toBe(true)
})
test.each([200, 503])('同工具请求串行，换用户后旧响应 %i 不生效', async (status) => {
  const session = useSessionStore()
  session.user = user
  const { fetchMock } = mockHttp()
  const slow = pendingResponse()
  fetchMock.mockReturnValueOnce(slow.promise)
  const { state } = mountLogic(useToolActions)
  const running = state.favorite('x', true)
  await state.favorite('x', true)
  expect(fetchMock).toHaveBeenCalledOnce()
  session.user = undefined
  await nextTick()
  slow.reply({}, status)
  await running
  expect(state.failure.value).toBe('')
  expect(state.pending.value.size).toBe(0)
})

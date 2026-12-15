// @vitest-environment jsdom
import { test, vi, expect } from 'vitest'
import { ApiError } from '@panmi/shared'
import { useAction } from '@/modules/admin/useAction'
import { setupWeb, mountLogic } from '../../../setup'
import { pendingResponse } from '../../../mocks/http'
import { useSessionStore } from '@/stores/session'
import { user } from '../../../fixtures/portal'
setupWeb()
test('任务进行中阻止重复提交，旧表单迟到的未登录响应不影响新身份', async () => {
  const { state, unmount } = mountLogic(useAction)
  const session = useSessionStore()
  const wait = pendingResponse()
  const initial = state.run(async () => {
    await wait.promise
    throw new ApiError(401, '旧身份失效', 'LOGIN_REQUIRED')
  })
  const duplicate = vi.fn()
  await state.run(duplicate)
  expect(duplicate).not.toHaveBeenCalled()
  unmount()
  session.user = user
  wait.reply({})
  await initial
  expect(session.login).toBe(false)
  expect(session.user).toEqual(user)
})
test('按载荷隔离请求键并显示服务端字段说明', async () => {
  const { state } = mountLogic(useAction)
  const key = state.idempotency({ points: 4 })
  expect(state.idempotency({ points: 4 })).toBe(key)
  expect(state.idempotency({ points: 5 })).not.toBe(key)
  await state.run(async () => {
    throw new ApiError(400, '请输入有效值', 'INVALID_INPUT', undefined, { code: '已被使用' })
  })
  expect(state.error.value).toContain('已被使用')
})

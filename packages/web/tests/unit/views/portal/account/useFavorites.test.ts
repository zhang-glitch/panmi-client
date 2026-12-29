// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils'
import { expect, test } from 'vitest'
import { useFavorites } from '@/views/portal/account/composables/useFavorites'
import { useSessionStore } from '@/stores/session'
import { mountLogic, setupWeb } from '../../../../setup'
import { mockHttp, pendingResponse } from '../../../../mocks/http'
import { user } from '../../../../fixtures/portal'
setupWeb()
test('切入收藏页时，外部收藏成功会替换还在途中的旧查询', async () => {
  const session = useSessionStore()
  session.user = user
  const { fetchMock, reply, request } = mockHttp()
  const old = pendingResponse()
  fetchMock.mockReturnValueOnce(old.promise)
  const { state } = mountLogic(useFavorites)
  reply({ items: [{ id: 'new' }] })
  session.favoriteChange = { id: 'new', favorite: true }
  await flushPromises()
  old.reply({ items: [] })
  await flushPromises()
  expect(request(0).signal?.aborted).toBe(true)
  expect(state.rows.value).toEqual([{ id: 'new' }])
  session.favoriteChange = { id: 'new', favorite: false }
  expect(state.rows.value).toEqual([])
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
async function start() {
  const api = mockHttp()
  const session = useSessionStore()
  session.user = user
  api.reply({ items: [{ id: 'a' }, { id: 'b' }] })
  const { state } = mountLogic(useFavorites)
  await flushPromises()
  return { ...api, session, ...state }
}
test('无效目标和重复操作不发请求，撤销失败后重试恢复原位', async () => {
  const s = await start()
  await s.undo()
  await s.remove('missing')
  s.reply({})
  await Promise.all([s.remove('a'), s.remove('a')])
  s.reply({ message: '失败' }, 503)
  await Promise.all([s.undo(), s.undo(), s.remove('b')])
  expect(s.failure.value).toBe('失败')
  expect(s.rows.value).toEqual([{ id: 'b' }])
  s.reply({})
  await s.undo()
  expect(s.rows.value).toEqual([{ id: 'a' }, { id: 'b' }])
  s.reply({})
  await s.remove('a')
  s.reply({})
  await Promise.all([s.remove('b'), s.undo()])
  expect(s.rows.value).toEqual([])
  s.reply({})
  await s.undo()
  expect(s.rows.value).toEqual([{ id: 'b' }])
  expect(s.fetchMock).toHaveBeenCalledTimes(7)
})
for (const action of ['remove', 'undo']) {
  test.each([200, 401])('%s 换号后丢弃迟到的 %i 响应', async (status) => {
    const s = await start()
    if (action === 'undo') {
      s.reply({})
      await s.remove('a')
    }
    const wait = pendingResponse()
    s.fetchMock.mockReturnValueOnce(wait.promise)
    const op = action === 'remove' ? s.remove('b') : s.undo()
    s.session.user = { ...user, id: '2' }
    const before = s.session.favoriteChange
    wait.reply({}, status)
    await op
    expect(s.session.favoriteChange).toBe(before)
    expect(s.session.login).toBe(false)
    expect(s.failure.value).toBe('')
  })
  test(action + ' 会话失效提示登录', async () => {
    const s = await start()
    if (action === 'undo') {
      s.reply({})
      await s.remove('b')
    }
    s.reply({}, 401)
    if (action === 'undo') await s.undo()
    else await s.remove('b')
    expect(s.session.login).toBe(true)
  })
}
test('其他入口收藏已有工具不刷新，新增工具仅重新读取一次', async () => {
  const s = await start()
  s.session.favoriteChange = { id: 'a', favorite: true }
  expect(s.fetchMock).toHaveBeenCalledOnce()
  s.reply({ items: [{ id: 'c' }, { id: 'a' }, { id: 'b' }] })
  s.session.favoriteChange = { id: 'c', favorite: true }
  await flushPromises()
  expect(s.rows.value.map((item) => item.id)).toEqual(['c', 'a', 'b'])
  expect(s.fetchMock).toHaveBeenCalledTimes(2)
})

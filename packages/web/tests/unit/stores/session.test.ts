import { createPinia, setActivePinia } from 'pinia'
import { mockHttp, pendingResponse } from '../../mocks/http'
import { user } from '../../fixtures/portal'
import { expect, test } from 'vitest'
import { useSessionStore } from '@/stores/session'

test('切换账号和会话失效立即清理缓存中的个人解锁标记', () => {
  setActivePinia(createPinia())
  const session = useSessionStore()
  session.user = { id: 'a', nickname: '甲', role: 'user' }
  session.unlocked.add('one')
  session.user = { id: 'b', nickname: '乙', role: 'user' }
  expect(session.unlocked.size).toBe(0)

  session.unlocked.add('two')
  session.requireLogin()
  expect(session.user).toBeUndefined()
  expect(session.unlocked.size).toBe(0)
  expect(session.login).toBe(true)
})

test.each([200, 503])(
  '慢身份探测不能覆盖新登录，会话失效后旧响应也不能恢复身份 (%i)',
  async (httpStatus) => {
    setActivePinia(createPinia())
    const session = useSessionStore()
    const { fetchMock, reply } = mockHttp()
    const slow = pendingResponse()
    fetchMock.mockReturnValueOnce(slow.promise)
    const first = session.identify()
    reply(user)
    await session.identify()
    slow.reply({ ...user, id: 'old' }, httpStatus)
    await first
    expect(session.user).toEqual(user)
    reply(user)
    const pending = session.identify()
    session.requireLogin()
    await pending
    expect(session.user).toBeUndefined()
  },
)

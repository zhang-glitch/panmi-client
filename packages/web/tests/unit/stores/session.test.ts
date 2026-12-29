import { createPinia, setActivePinia } from 'pinia'
import { mockHttp, pendingResponse } from '../../mocks/http'
import { user } from '../../fixtures/portal'
import { expect, test, vi } from 'vitest'
import { useSessionStore } from '@/stores/session'

test('切换账号和会话失效立即清理缓存中的个人解锁记录', () => {
  setActivePinia(createPinia())
  const session = useSessionStore()
  session.user = { id: 'a', nickname: '甲', role: 'user' }
  session.accountCache.unlocked.writer()({ items: [] })
  session.user = { id: 'b', nickname: '乙', role: 'user' }
  expect(session.accountCache.unlocked.read()).toBeUndefined()

  session.accountCache.unlocked.writer()({ items: [] })
  session.requireLogin()
  expect(session.user).toBeUndefined()
  expect(session.accountCache.unlocked.read()).toBeUndefined()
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
    const parent = new AbortController()
    const first = session.identify(parent.signal)
    reply(user)
    const next = session.identify()
    parent.abort()
    await next
    expect(session.retryPaused).toBe(false)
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

test('退出失败允许重试，已过期视为注销完成，清空未读和管理入口', async () => {
  setActivePinia(createPinia())
  const session = useSessionStore()
  const { reply } = mockHttp()
  session.user = user
  session.lastAdmin = '/admin/site'
  session.inboxRevision = 3
  reply({}, 503)
  await expect(session.signOut()).rejects.toMatchObject({ status: 503 })
  expect(session.user).toEqual(user)
  reply({}, 401)
  await session.signOut()
  expect(session.lastAdmin).toBe('/admin')
  expect(session.inboxRevision).toBe(0)
  expect(session.login).toBe(false)
  expect(session.user).toBeUndefined()
})

test('复核缺少重试头时等待一个窗口，随后确认会话已过期才清理身份', async () => {
  setActivePinia(createPinia())
  const session = useSessionStore()
  const { reply } = mockHttp()
  session.user = user
  reply({ code: 'RATE_LIMITED' }, 429)
  vi.useFakeTimers()
  try {
    const pending = session.identify()
    await vi.advanceTimersByTimeAsync(0)
    expect(session.retryIn).toBe(60)
    expect(session.user).toEqual(user)
    reply({ code: 'LOGIN_REQUIRED' }, 401)
    await vi.advanceTimersByTimeAsync(60000)
    await pending
    expect(session.user).toBeUndefined()
  } finally {
    vi.useRealTimers()
  }
})

test('初次探测遇到限流后自动恢复，取消等待不会恢复旧身份', async () => {
  setActivePinia(createPinia())
  const session = useSessionStore()
  const { fetchMock, reply } = mockHttp()
  vi.useFakeTimers()
  try {
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 429, headers: { 'Retry-After': '2' } }))
    reply(user)
    const pending = session.identify()
    await vi.advanceTimersByTimeAsync(1000)
    expect(session.retryIn).toBe(1)
    expect(session.identifying).toBe(true)
    await vi.advanceTimersByTimeAsync(1000)
    await pending
    expect(session.user).toEqual(user)
    reply({}, 429)
    const cancelled = session.identify()
    await vi.advanceTimersByTimeAsync(0)
    session.expire(false)
    await cancelled
    await vi.advanceTimersByTimeAsync(61000)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(session.user).toBeUndefined()
    expect(session.retryIn).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})

test.each([401, 403, 408, 503, 0])('首屏身份补查只处理临时故障且最多一次（%i）', async (status) => {
  const session = useSessionStore(createPinia())
  const { fetchMock, reply } = mockHttp()
  if (status) reply({}, status)
  else fetchMock.mockRejectedValueOnce(new TypeError('offline'))
  await session.identify(undefined, 'startup')
  reply({}, 429)
  const transient = !status || status === 408 || status >= 500
  await session.identify(undefined, 'recovery')
  await session.identify(undefined, 'recovery')
  expect(fetchMock).toHaveBeenCalledTimes(transient ? 2 : 1)
  expect(session.retryPaused).toBe(transient)
})

test('退出清除尚未使用的补查机会', async () => {
  const session = useSessionStore(createPinia())
  const { fetchMock, reply } = mockHttp()
  reply({}, 503)
  await session.identify(undefined, 'startup')
  session.expire(false)
  await session.identify(undefined, 'recovery')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('前台复核不读取头像，原账号沿用头像，换人后不能沿用', async () => {
  const session = useSessionStore(createPinia())
  const { reply, request } = mockHttp()
  session.user = { ...user, avatar: 'old' }
  reply({ ...user, balance: 0 })
  await session.identify(undefined, 'verify')
  expect(request(0).path).toBe('/api/me?avatar=0')
  expect(session.user).toMatchObject({ balance: 0, avatar: 'old' })
  reply({ ...user, id: 'new' })
  await session.identify(undefined, 'verify')
  expect(session.user?.avatar).toBeNull()
})

test('前台复核超时不销毁已有会话，重试正常后解除暂停', async () => {
  setActivePinia(createPinia())
  const session = useSessionStore()
  const { fetchMock, reply } = mockHttp()
  session.user = user
  vi.useFakeTimers()
  try {
    fetchMock.mockImplementationOnce(
      (_, init) =>
        new Promise((_, reject) => {
          const signal = init!.signal!
          signal.addEventListener('abort', () => reject(signal.reason), { once: true })
        }),
    )
    const attempt = session.identify(undefined, 'verify')
    await vi.advanceTimersByTimeAsync(10000)
    await attempt
    expect(session.pauseReason).toBe('unavailable')
    expect(session.user).toEqual(user)
    expect(session.identifying).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    reply(user)
    await session.identify(undefined, 'verify')
    expect(session.retryPaused).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})

test('外部登录流程超时清除身份，主动取消不影响既有会话', async () => {
  setActivePinia(createPinia())
  const session = useSessionStore()
  const { reply } = mockHttp()
  session.user = user
  for (const reason of ['AbortError', 'TimeoutError']) {
    reply({}, 503)
    await session.identify(AbortSignal.abort(new DOMException('', reason)))
    expect(session.user).toEqual(reason === 'AbortError' ? user : undefined)
  }
})

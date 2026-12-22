import { expect, test, vi } from 'vitest'
import { request, errorMessage, webClient, bindSession } from '@/api/http'
import { getTools } from '@/api/tools'
import { getRanking } from '@/api/github'
import { getInbox } from '@/api/messages'
import { reportResource } from '@/api/resource'
import { mockHttp, pendingResponse } from '../../mocks/http'

test('成功响应必须能解析，网关错误使用统一提示', async () => {
  const { fetchMock } = mockHttp()
  fetchMock
    .mockResolvedValueOnce(new Response('html'))
    .mockResolvedValueOnce(new Response('html', { status: 502 }))
  await expect(request('/me')).rejects.toThrow('Invalid response')
  await expect(request('/me')).rejects.toMatchObject({ status: 502, code: 'HTTP_ERROR' })
  expect(errorMessage(new Error('private'))).toBe('网络异常，请重试')
})
test('分页参数和路径分别编码，游客与登录用户请求不同消息源', async () => {
  const { reply, request: call } = mockHttp()
  const { signal } = new AbortController()
  for (let i = 0; i < 4; i++) reply({ items: [] })
  await getRanking('x/y', signal, new URLSearchParams({ mode: 'new', period: 'today' }))
  await getInbox(false, '', signal)
  await getInbox(true, 'a+b', signal)
  await getTools('c++', 'a&b', '', 'r/2', signal)
  expect(call(0).path).toBe('/api/github/rankings/x%2Fy/results?mode=new&period=today')
  expect(call(1).path).toBe('/api/notices')
  expect(call(2).path).toBe('/api/messages?cursor=a%2Bb')
  expect(call(3).path).toBe('/api/tools?keyword=c%2B%2B&category=a%26b&cursor=r%2F2')
})
test('仅其他原因附带说明，写请求带幂等键和同源凭证', async () => {
  const { reply, request: call, fetchMock } = mockHttp()
  reply({})
  reply({})
  await reportResource('a/b', 'invalid', '旧说明', 'key1')
  await reportResource('a/b', 'other', '新说明', 'key2')
  expect(call(0)).toMatchObject({ path: '/api/resource/a%2Fb/report', key: 'key1', method: 'POST' })
  expect(call(0).body).toEqual({ reason: 'invalid' })
  expect(call(1).body).toEqual({ reason: 'other', description: '新说明' })
  expect(fetchMock.mock.calls[0][1]).toMatchObject({
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
  })
})

test('取消的页面请求即使收到 401 也不注销会话或写入旧版本头', async () => {
  const { fetchMock } = mockHttp()
  const delayed = pendingResponse()
  fetchMock.mockReturnValueOnce(delayed.promise)
  const expire = vi.fn()
  const read = vi.fn()
  const page = new AbortController()
  bindSession({ signal: new AbortController().signal, expire })
  try {
    const pending = webClient(read)('/admin/config/site_config', { signal: page.signal })
    page.abort()
    delayed.reply({}, 401)
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(expire).not.toHaveBeenCalled()
    expect(read).not.toHaveBeenCalled()
  } finally {
    bindSession()
  }
})

test('旧浏览器取消请求未提供 reason 时仍抛出 AbortError', async () => {
  const { reply } = mockHttp()
  reply({ data: 1 })
  const page = new AbortController()
  page.abort()
  Object.defineProperty(page.signal, 'reason', { value: undefined })
  const read = vi.fn()
  await expect(webClient(read)('/config/public', { signal: page.signal })).rejects.toMatchObject({
    name: 'AbortError',
  })
  expect(read).not.toHaveBeenCalled()
})

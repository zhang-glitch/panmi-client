import { test, expect, vi } from 'vitest'
import { client } from '../../src/api/client'
test('保留服务端错误和字段定位', async () => {
  const data = {
    code: 'INVALID_INPUT',
    message: '参数错误',
    requestId: 'req',
    fields: { keyword: '必填' },
  }
  await expect(client(async () => ({ status: 400, data }))('/search')).rejects.toMatchObject({
    ...data,
    status: 400,
  })
})
test('传递取消信号与幂等键，不自动重试', async () => {
  const transport = vi.fn(async () => ({ status: 200, data: { balance: 1 } }))
  const opts = {
    method: 'POST' as const,
    signal: new AbortController().signal,
    headers: { 'Idempotency-Key': 'key' },
  }
  expect(await client(transport)('/points/signin', opts)).toEqual({ balance: 1 })
  expect(transport).toHaveBeenCalledExactlyOnceWith('/points/signin', opts)
})

test.each([null, {}, { message: '', code: '' }])(
  '无有效错误体时保留状态码并统一回退 %j',
  async (data) => {
    await expect(client(async () => ({ status: 503, data }))('/test')).rejects.toMatchObject({
      status: 503,
      code: 'HTTP_ERROR',
      message: '服务暂时不可用，请稍后重试',
    })
  },
)

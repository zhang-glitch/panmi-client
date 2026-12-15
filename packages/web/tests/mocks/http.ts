import { vi } from 'vitest'

/** 每次请求生成独立 Response，保留 fetch 的单次消费语义。 */
export function mockHttp() {
  const fetchMock = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fetchMock)
  function reply(data: unknown, status = 200) {
    fetchMock.mockResolvedValueOnce(Response.json(data, { status }))
  }
  function request(index: number) {
    const [path, options] = fetchMock.mock.calls[index]
    return {
      path,
      method: options?.method ?? 'GET',
      signal: options?.signal,
      key: new Headers(options?.headers).get('Idempotency-Key'),
      body: options?.body ? JSON.parse(String(options.body)) : undefined,
    }
  }
  return { fetchMock, reply, request }
}

/** 由测试决定返回顺序，模拟已经取消但仍可能送达的响应。 */
export function pendingResponse() {
  let send!: (response: Response) => void
  const promise = new Promise<Response>((resolve) => {
    send = resolve
  })
  return { promise, reply: (data: unknown, status = 200) => send(Response.json(data, { status })) }
}

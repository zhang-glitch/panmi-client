import { client, ApiError } from '@panmi/shared'

// Web 只负责同源凭证、序列化和 HTTP 解析。跨端错误由 shared 统一转换。
export const request = client<AbortSignal>(async (path, { body, signal, headers, method }) => {
  const response = await fetch((import.meta.env.VITE_API_BASE || '/api') + path, {
    method,
    signal,
    credentials: 'same-origin',
    headers: body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (response.ok && data === null) throw Error('Invalid response')
  return { status: response.status, data }
})
export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : '网络异常，请重试')

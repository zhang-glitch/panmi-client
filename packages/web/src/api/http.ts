import { client, ApiError } from '@panmi/shared'

// Web 只负责同源凭证、序列化和 HTTP 解析。跨端错误由 shared 统一转换。
// 单次请求独立读取版本头，并行配置查询不可共用 ETag。
export function webClient(readHeaders?: (headers: Headers) => void) {
  return client<AbortSignal>(async (path, { body, signal, headers, method }) => {
    // 上传沿用同一套凭证和错误转换。multipart 的边界由浏览器根据表单生成。
    const multipart = body instanceof FormData
    const response = await fetch((import.meta.env.VITE_API_BASE || '/api') + path, {
      method,
      signal,
      credentials: 'same-origin',
      headers:
        multipart || body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
      body: multipart ? body : JSON.stringify(body),
    })
    readHeaders?.(response.headers)
    const data = await response.json().catch(() => null)
    if (response.ok && data === null) throw Error('Invalid response')
    return { status: response.status, data }
  })
}
export const request = webClient()
export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : '网络异常，请重试')

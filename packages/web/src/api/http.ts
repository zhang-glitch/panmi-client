import { withCancellation } from './cancellation'
import { client, ApiError } from '@panmi/shared'

// 由应用根组件为已登录请求设置统一的失效边界，避免请求层反向依赖 Pinia。
type SessionScope = { signal: AbortSignal; expire: (prompt: boolean) => void }
let scope: SessionScope | undefined
export function bindSession(next?: SessionScope) {
  scope = next
}

// Web 只负责同源凭证、序列化和 HTTP 解析。跨端错误由 shared 统一转换。
// 单次请求独立读取版本头，并行配置查询不可共用 ETag。
export function webClient(readHeaders?: (headers: Headers) => void) {
  return client<AbortSignal>(async (path, { body, signal, headers, method }) => {
    // 上传沿用同一套凭证和错误转换。multipart 的边界由浏览器根据表单生成。
    const identity =
      path === '/me' || path.startsWith('/me?') || path.startsWith('/auth/') || path === '/config/public'
    const owner = identity ? undefined : scope
    async function send(signal?: AbortSignal) {
      const multipart = body instanceof FormData
      const response = await fetch((import.meta.env.VITE_API_BASE || '/api') + path, {
        method,
        signal,
        credentials: 'same-origin',
        headers:
          multipart || body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
        body: multipart ? body : JSON.stringify(body),
      })
      const data = await response.json().catch(() => null)
      // 读取正文期间页面也可能已离开，迟到的响应不能更新配置版本或触发重新登录。
      if ((owner || readHeaders) && signal?.aborted)
        throw signal.reason ?? new DOMException('请求已取消', 'AbortError')
      readHeaders?.(response.headers)
      // 即便底层请求忽略取消，也不能用上一会话的响应注销新账号。
      if (owner) {
        if (response.status === 401) owner.expire(path !== '/messages/unread-count')
        else if (response.status === 403 && data?.code === 'USER_BANNED') owner.expire(false)
      }
      if (response.ok && data === null) throw Error('Invalid response')
      const retryAfter =
        response.status === 429 ? Number(response.headers.get('Retry-After')) : undefined
      return { status: response.status, data, retryAfter }
    }
    if (owner && signal) return withCancellation([signal, owner.signal], 0, send)
    return send(owner?.signal ?? signal)
  })
}
export const request = webClient()
export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : '网络异常，请重试')

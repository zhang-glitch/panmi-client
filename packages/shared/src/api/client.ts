export interface Options<S> {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: S
  headers?: Record<string, string>
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
    public requestId?: string,
    public fields?: Record<string, string>,
    public retryAfter?: number,
  ) {
    super(message)
  }
}
/** 各端注入自己的传输层和取消信号。这里保留错误字段，由调用方决定重试时机。 */
export function client<S>(
  transport: (
    path: string,
    opts: Options<S>,
  ) => Promise<{ status: number; data: unknown; retryAfter?: number }>,
) {
  return async function request<T>(path: string, opts: Options<S> = {}): Promise<T> {
    const { status, data, retryAfter } = await transport(path, opts)
    if (status < 200 || status >= 300) {
      const err = data as Partial<ApiError> | null
      throw new ApiError(
        status,
        err?.message || '服务暂时不可用，请稍后重试',
        err?.code || 'HTTP_ERROR',
        err?.requestId,
        err?.fields,
        retryAfter,
      )
    }
    return data as T
  }
}

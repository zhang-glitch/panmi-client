// 兼容只支持 AbortController 的浏览器。请求结束后移除监听，避免在长会话上堆积。
export async function withCancellation<T>(
  parents: AbortSignal[],
  timeout: number,
  task: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController()
  const cancel = (event: Event) => controller.abort((event.target as AbortSignal).reason)
  const timer = timeout
    ? setTimeout(() => controller.abort(new DOMException('请求超时', 'TimeoutError')), timeout)
    : undefined
  try {
    for (const parent of parents) {
      if (parent.aborted) controller.abort(parent.reason)
      else parent.addEventListener('abort', cancel, { once: true })
    }
    return await task(controller.signal)
  } finally {
    clearTimeout(timer)
    for (const parent of parents) parent.removeEventListener('abort', cancel)
  }
}

import { ApiError, type SearchSession } from '@panmi/shared'
import { onActivated, onDeactivated, onScopeDispose } from 'vue'
import { progressURL, searchResources, type SearchPage, type SearchQuery } from '@/api/search'
import { withCancellation } from '@/api/cancellation'

// SSE 只订阅已有搜索。关闭浏览器自动重连，连接异常后同轮回退到 JSON 轮询。
export function useSearchUpdates(
  query: SearchQuery,
  apply: (page: SearchPage) => void,
  session: SearchSession,
  expire: (invalid?: string) => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined
  let stream: EventSource | undefined
  let fallback = false
  let token = ''
  let active = true
  let paging = false
  function pause() {
    clearTimeout(timer)
    stream?.close()
    stream = undefined
    controller?.abort()
    controller = undefined
  }
  function stop() {
    pause()
    token = ''
    paging = false
  }
  function schedule(delay = 2500) {
    if (!paging && active && token && !document.hidden) timer = setTimeout(check, delay)
  }
  function checkExpiry() {
    if (!session.expired) return false
    stop()
    expire('搜索结果已过期，请重试')
    return true
  }
  async function check() {
    if (checkExpiry()) return
    const current = new AbortController()
    controller = current
    try {
      const page = await withCancellation([current.signal], 5000, (signal) =>
        searchResources(query, '', signal, token, true, session.progressVersion),
      )
      if (current.signal.aborted) return
      if (!page.running) stop()
      apply(page)
      if (!page.running) return
    } catch (error) {
      if (!current.signal.aborted && error instanceof ApiError && error.code === 'CURSOR_INVALID') {
        stop()
        expire(error.message)
        return
      }
      // 网络波动不替换已展示的内容。
    }
    if (current.signal.aborted) return
    controller = undefined
    if (!session.interrupted && session.clock.now() < session.until) schedule()
    else {
      // 保留原任务，网络恢复或重新显示时只自动检查一次。
      pause()
      expire()
    }
  }
  function connect(delay = 2500) {
    if (paging || !active || !token || document.hidden || checkExpiry()) return
    if (session.interrupted) return retry(false)
    if (fallback || typeof EventSource === 'undefined') return schedule(delay)
    function degrade() {
      pause()
      fallback = true
      schedule(0)
    }
    try {
      const source = new EventSource(progressURL(query, token))
      stream = source
      source.onerror = () => {
        if (source === stream) degrade()
      }
      // 空闲时服务端每三轮发一次心跳。连续丢失两次后留一秒网络余量，再回退原任务。
      const keepAlive = () => {
        if (source !== stream) return
        clearTimeout(timer)
        timer = setTimeout(degrade, Math.max(0, Math.min(7000, session.until - session.clock.now())))
      }
      source.addEventListener('heartbeat', keepAlive)
      source.onmessage = (event) => {
        if (source !== stream) return
        keepAlive()
        try {
          const page: SearchPage = JSON.parse(event.data)
          if (!Array.isArray(page.items) || typeof page.running !== 'boolean') return degrade()
          if (!page.running) stop()
          apply(page)
        } catch {
          degrade()
        }
      }
      // 代理缓冲或半开连接可能始终不触发 error。首个事件超过五秒就主动回退。
      timer = setTimeout(degrade, 5000)
    } catch {
      degrade()
    }
  }
  function start(snapshot: string) {
    stop()
    fallback = false
    token = snapshot
    connect()
  }
  function retry(manual = true) {
    if (!active || paging || document.hidden || !token || controller || !session.claimRetry(manual))
      return
    return check()
  }
  const online = () => retry(false)
  function resume() {
    if (active && !document.hidden && controller) return
    pause()
    connect(0)
  }
  window.addEventListener('online', online)
  document.addEventListener('visibilitychange', resume)
  onActivated(() => {
    if (!active) {
      active = true
      resume()
    }
  })
  onDeactivated(() => {
    active = false
    pause()
  })
  onScopeDispose(() => {
    stop()
    window.removeEventListener('online', online)
    document.removeEventListener('visibilitychange', resume)
  })
  // 续页本身会返回任务状态。暂停并取消并发轮询，防止旧响应覆盖终态。
  function page(active: boolean) {
    paging = active
    pause()
    if (!paging && !session.interrupted) connect()
  }
  return { start, stop, page, retry }
}

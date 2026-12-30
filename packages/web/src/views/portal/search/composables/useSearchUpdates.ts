import { ApiError } from '@panmi/shared'
import { onActivated, onDeactivated, onScopeDispose } from 'vue'
import { searchResources, type SearchPage, type SearchQuery } from '@/api/search'
import { withCancellation } from '@/api/cancellation'

// 运行中只读任务状态。按身份、搜索条件切换时撤销旧请求，避免迟到响应串页。
export function useSearchUpdates(
  query: SearchQuery,
  finish: (page: SearchPage) => void,
  expire: () => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | undefined
  let token = ''
  let until = 0
  let active = true
  let paging = false
  function pause() {
    clearTimeout(timer)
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
  async function check() {
    const current = new AbortController()
    controller = current
    try {
      const page = await withCancellation([current.signal], 5000, (signal) =>
        searchResources(query, '', signal, token, true),
      )
      if (current.signal.aborted) return
      if (!page.running) {
        stop()
        finish(page)
        return
      }
    } catch (error) {
      if (!current.signal.aborted && error instanceof ApiError && error.code === 'CURSOR_INVALID') {
        stop()
        expire()
        return
      }
      // 网络波动不替换已展示的内容。
    }
    if (current.signal.aborted) return
    if (Date.now() < until) schedule()
    else {
      stop()
      expire()
    }
  }
  function start(snapshot: string) {
    stop()
    token = snapshot
    until = Date.now() + 35000
    schedule()
  }
  function resume() {
    pause()
    schedule(0)
  }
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
    document.removeEventListener('visibilitychange', resume)
  })
  // 续页本身会返回任务状态。暂停并取消并发轮询，防止旧响应覆盖终态。
  function page(active: boolean) {
    paging = active
    pause()
    if (!paging) schedule()
  }
  return { start, stop, page }
}

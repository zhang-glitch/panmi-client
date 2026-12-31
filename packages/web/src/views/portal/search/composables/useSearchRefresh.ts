import { onDeactivated, onScopeDispose, ref } from 'vue'
import { searchResources, type SearchPage, type SearchQuery } from '@/api/search'
import { withCancellation } from '@/api/cancellation'

// 仅预取首页。自动检查不占用工具栏，用户主动重试时在原位显示进度。
export function useSearchRefresh(
  query: SearchQuery,
  compare: (page: SearchPage, expiresAt: number) => 'same' | 'restart' | 'ready',
  replace: (page: SearchPage, expiresAt: number) => void,
  clock: { now(): number },
) {
  const state = ref<'checking' | 'retrying' | 'failed' | 'ready' | 'restart'>()
  let pending: { page: SearchPage; expiresAt: number } | undefined
  let controller: AbortController | undefined

  function stop() {
    controller?.abort()
    controller = pending = state.value = undefined
  }
  onScopeDispose(stop)
  onDeactivated(() => {
    // 离开时取消在途请求，已经就绪的首页可在同一次浏览中复用。
    if (controller) stop()
  })

  async function check() {
    if (controller || (pending && clock.now() < pending.expiresAt)) return
    const retry = state.value === 'failed'
    stop()
    const current = new AbortController()
    controller = current
    state.value = retry ? 'retrying' : 'checking'
    try {
      const page = await withCancellation([current.signal], 35000, (signal) =>
        searchResources(query, '', signal),
      )
      if (current.signal.aborted) return
      if (page.remainingMs <= 0 || (page.partial && !page.items.length)) {
        state.value = 'failed'
        return
      }
      // 预取后等待用户确认的时间同样计入凭证期限。
      const expiresAt = clock.now() + page.remainingMs
      const result = compare(page, expiresAt)
      if (result === 'same') state.value = undefined
      else {
        pending = { page, expiresAt }
        state.value = result
      }
    } catch {
      if (!current.signal.aborted) state.value = 'failed'
    } finally {
      if (controller === current) controller = undefined
    }
  }

  function apply() {
    if (!pending || clock.now() >= pending.expiresAt) return check()
    const { page, expiresAt } = pending
    stop()
    replace(page, expiresAt)
    window.scrollTo(0, 0)
  }
  return { state, stop, check, apply }
}

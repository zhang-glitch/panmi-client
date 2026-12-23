import { onDeactivated, onScopeDispose, ref } from 'vue'
import { searchResources, type SearchPage, type SearchQuery } from '@/api/search'
import { withCancellation } from '@/api/cancellation'

export const snapshotLifetime = 5 * 60_000

// 补搜凭证寿命短，收到后立即使用。补搜只返回更新游标，需再取对应的第一页。
async function firstPage(query: SearchQuery, signal: AbortSignal) {
  const page = await searchResources(query, '', signal)
  if (!page.supplement) return page
  return withCancellation([signal], 8000, async (child) => {
    const extra = await searchResources(query, '', child, page.supplement)
    return extra.updateCursor ? searchResources(query, extra.updateCursor, child) : page
  })
}

// 仅预取首页。自动检查不占用工具栏，用户主动重试时在原位显示进度。
export function useSearchRefresh(
  query: SearchQuery,
  compare: (page: SearchPage, at: number) => 'same' | 'restart' | 'ready',
  replace: (page: SearchPage, at: number) => void,
) {
  const state = ref<'checking' | 'retrying' | 'failed' | 'ready' | 'restart'>()
  let pending: { page: SearchPage; at: number } | undefined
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
    if (controller || (pending && Date.now() - pending.at < snapshotLifetime)) return
    const retry = state.value === 'failed'
    stop()
    const current = new AbortController()
    controller = current
    state.value = retry ? 'retrying' : 'checking'
    try {
      const page = await withCancellation([current.signal], 35000, (signal) => firstPage(query, signal))
      if (current.signal.aborted) return
      if (page.partial && !page.items.length) {
        state.value = 'failed'
        return
      }
      const at = Date.now()
      const result = compare(page, at)
      if (result === 'same') state.value = undefined
      else {
        pending = { page, at }
        state.value = result
      }
    } catch {
      if (!current.signal.aborted) state.value = 'failed'
    } finally {
      if (controller === current) controller = undefined
    }
  }

  function apply() {
    if (!pending || Date.now() - pending.at >= snapshotLifetime) return check()
    const { page, at } = pending
    stop()
    replace(page, at)
    window.scrollTo(0, 0)
  }
  return { state, stop, check, apply }
}

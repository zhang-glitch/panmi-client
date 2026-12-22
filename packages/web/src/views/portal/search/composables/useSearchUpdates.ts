import { onActivated, onBeforeUnmount, onDeactivated, ref } from 'vue'
import { withCancellation } from '@/api/cancellation'
import { searchResources, type SearchPage, type SearchQuery } from '@/api/search'

// 首搜、原列表翻页和补搜互不等待。游标只留在当前页面内存，详情返回时不自动切换列表。
export function useSearchUpdates(query: SearchQuery, replace: (page: SearchPage) => void) {
  const checking = ref(false)
  const applying = ref(false)
  const added = ref(0)
  const notice = ref('')
  let update = ''
  let active = true
  let current: AbortController | undefined
  function stop() {
    current?.abort()
    checking.value = applying.value = false
    added.value = 0
    update = notice.value = ''
  }
  onBeforeUnmount(stop)
  onActivated(() => {
    active = true
  })
  onDeactivated(() => {
    active = false
    stop()
  })
  async function check(ticket: string) {
    if (!active) return
    const controller = new AbortController()
    current = controller
    checking.value = true
    try {
      const page = await withCancellation([controller.signal], 8000, (signal) =>
        searchResources(query, '', signal, ticket),
      )
      if (!controller.signal.aborted && page.updateCursor && page.added) {
        update = page.updateCursor
        added.value = page.added
      }
    } catch {
      // 补搜只尝试一次，不替代已有列表的分页错误和手动重试入口。
    } finally {
      if (!controller.signal.aborted) checking.value = false
    }
  }
  async function apply() {
    if (!update || applying.value) return
    const controller = new AbortController()
    current = controller
    applying.value = true
    try {
      const page = await withCancellation([controller.signal], 8000, (signal) =>
        searchResources(query, update, signal),
      )
      if (controller.signal.aborted) return
      stop()
      replace(page)
    } catch {
      if (controller.signal.aborted) return
      stop()
      notice.value = '更新未能加载，已保留原结果'
    }
  }
  return { checking, applying, added, notice, stop, check, apply }
}

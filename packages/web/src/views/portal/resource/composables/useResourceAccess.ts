import { requestId } from '@/utils/requestId'
import { ref, watch } from 'vue'
import { ApiError, type ResourceLink, type ResourceSummary } from '@panmi/shared'
import { getDetail, getSummary, unlockResource } from '@/api/resource'
import { errorMessage } from '@/api/http'
import { useSessionStore } from '@/stores/session'

/** 摘要可公开读取，链接只属于当前身份。刷新报价、登录或换资源都不能自动扣分。 */
export function useResourceAccess(resourceId: () => string) {
  const session = useSessionStore()
  const item = ref<ResourceSummary>()
  // 报价重新核实时保留公开标题和元数据，旧链接和确认按钮立即撤下。
  const preview = ref<Pick<ResourceSummary, 'title' | 'source' | 'publishedAt' | 'sizeBytes' | 'type'>>()
  const link = ref<ResourceLink>()
  const changed = ref(false)
  const insufficient = ref(false)
  const error = ref('')
  const busy = ref(false)
  const revision = ref(0)
  let pending: { cost: number; key: string } | undefined

  function refresh() {
    if (!busy.value) revision.value++
  }

  watch(
    [resourceId, () => session.user?.id, revision],
    async ([id, userId], previous, cleanup) => {
      const controller = new AbortController()
      const { signal } = controller
      cleanup(() => {
        // 让未完成的写操作也能通过报价对象识别页面已失效。
        controller.abort()
        item.value = undefined
      })
      if (previous[0] !== id) preview.value = undefined
      if (previous[0] !== id || previous[1] !== userId) {
        pending = undefined
        changed.value = false
      }
      insufficient.value = false
      link.value = undefined
      busy.value = false
      error.value = ''
      try {
        const summary = await getSummary(id, signal)
        if (signal.aborted) return
        const { title, source, publishedAt, sizeBytes, type } = summary
        preview.value = { title, source, publishedAt, sizeBytes, type }
        item.value = summary
        if (pending && pending.cost !== summary.cost) changed.value = true
        if (userId && summary.isUnlocked) {
          const detail = await getDetail(id, signal)
          if (!signal.aborted) {
            error.value = ''
            link.value = detail
            session.unlocked.add(summary.id)
          }
        }
      } catch (e) {
        if (!signal.aborted) error.value = errorMessage(e)
      }
    },
    { immediate: true, flush: 'sync' },
  )

  async function unlock() {
    const quote = item.value
    if (busy.value || !quote || quote.isUnlocked || !session.user) return
    busy.value = true
    error.value = ''
    // 同一报价超时后复用幂等键。写请求可能已在服务端完成，过期响应不得写回新页面。
    try {
      if (pending?.cost !== quote.cost) pending = { cost: quote.cost, key: requestId() }
      const detail = await session.accountCache.change(
        ['unlocked', 'balance', 'transactions'],
        unlockResource(quote.id, quote.cost, pending.key),
      )
      if (item.value !== quote) return
      link.value = detail
      quote.isUnlocked = true
      session.unlocked.add(quote.id)
      changed.value = false
    } catch (e) {
      if (item.value !== quote) return
      if (e instanceof ApiError && e.status === 401) {
        session.requireLogin()
      } else if (e instanceof ApiError && e.code === 'PRICE_CHANGED') {
        pending = undefined
        changed.value = true
        revision.value++
      } else if (e instanceof ApiError && e.code === 'POINTS_INSUFFICIENT') {
        insufficient.value = true
      } else if (!(e instanceof ApiError) || e.status >= 500) {
        // 写入结果不确定时先重查授权。仅在用户再次确认后才用原键重试。
        revision.value++
        error.value = errorMessage(e)
      } else {
        error.value = errorMessage(e)
      }
    } finally {
      if (item.value === quote) busy.value = false
    }
  }
  return { item, preview, link, busy, changed, insufficient, error, refresh, unlock }
}

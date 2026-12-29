import { requestId } from '@/utils/requestId'
import { nextTick, onScopeDispose, ref, watch } from 'vue'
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
  const recheck = ref(0)
  const reconciling = ref(false)
  let pending: { cost: number; key: string } | undefined

  function refresh() {
    if (!busy.value) revision.value++
  }

  // 直达详情时复用首屏身份探测，避免先按游客读取、随后又按账号重读。
  // 只等首轮结果，不等限流倒计时。之后登录、换人仍会重新核对报价和授权。
  const resolving = () => session.identifying && !session.retryIn && !session.user
  const starting = ref(resolving())
  if (starting.value) watch(resolving, () => (starting.value = false), { once: true })

  // 限流等待期间可能拿到旧账号的摘要。401 到达时也要取消尚未返回的旧读取。
  watch(
    () => session.guestRevision,
    () => {
      if (!starting.value && (!item.value || item.value.isUnlocked || item.value.balance !== undefined))
        refresh()
    },
    { flush: 'sync' },
  )

  // 同账号回到前台，先同步余额。免费解锁不改变余额，未解锁的卡片仍需核实授权。
  watch(
    () => session.user,
    (current, previous) => {
      const quote = item.value
      if (!current || current.id !== previous?.id || !quote || quote.isUnlocked || busy.value) return
      if (current.balance !== undefined) quote.balance = current.balance
      recheck.value++
    },
  )
  onScopeDispose(() => {
    item.value = undefined
  })

  watch(
    [resourceId, () => session.user?.id, revision, starting, recheck],
    async ([id, userId, , , check], previous, cleanup) => {
      if (starting.value) return
      const controller = new AbortController()
      const { signal } = controller
      cleanup(() => controller.abort())
      const retained = previous[4] !== undefined && previous[4] !== check ? item.value : undefined
      item.value = retained
      if (previous[0] !== id) preview.value = undefined
      if (previous[0] !== id || previous[1] !== userId) {
        pending = undefined
        reconciling.value = false
        changed.value = false
      }
      insufficient.value = false
      link.value = undefined
      busy.value = !!retained
      error.value = ''
      // 退出或换人时同步撤下私人信息。等根布局更新后，只由仍挂载的页面发请求。
      if (previous[1] && previous[1] !== userId) {
        await nextTick()
        if (signal.aborted) return
      }
      try {
        const summary = await getSummary(id, signal)
        if (signal.aborted) return
        // 会话已过期时公开接口会返回游客摘要，不能沿用本地登录状态。
        if (userId && summary.balance === undefined) {
          session.requireLogin()
          return
        }
        const { title, source, publishedAt, sizeBytes, type } = summary
        preview.value = { title, source, publishedAt, sizeBytes, type }
        item.value = summary
        if ((pending && pending.cost !== summary.cost) || (retained && retained.cost !== summary.cost))
          changed.value = true
        if (userId && summary.isUnlocked) {
          const detail = await getDetail(id, signal)
          if (!signal.aborted) {
            error.value = ''
            link.value = detail
          }
        }
      } catch (e) {
        if (!signal.aborted) {
          if (item.value === retained) item.value = undefined
          error.value =
            e instanceof DOMException && e.name === 'TimeoutError' ? '加载超时，请重试' : errorMessage(e)
        }
      } finally {
        if (!signal.aborted) {
          busy.value = false
          reconciling.value = false
        }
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
        reconciling.value = true
        revision.value++
        error.value =
          e instanceof DOMException && e.name === 'TimeoutError'
            ? '解锁超时，暂未查到解锁记录。'
            : errorMessage(e)
      } else {
        error.value = errorMessage(e)
      }
    } finally {
      if (item.value === quote) busy.value = false
    }
  }
  return { item, preview, link, busy, changed, insufficient, error, refresh, unlock, reconciling }
}

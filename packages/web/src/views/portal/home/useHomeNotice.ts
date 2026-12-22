import { computed, onActivated, onDeactivated, ref, watch } from 'vue'
import { withCancellation } from '@/api/cancellation'
import { dismissNotice, getLatestNotice, type HomeNotice } from '@/api/messages'
import { useSessionStore } from '@/stores/session'
import { read, write } from '@/utils/storage'

export function useHomeNotice() {
  const session = useSessionStore()
  let seen: { key: string; id?: string } | undefined
  const latest = ref<HomeNotice | null>()
  const dismissed = ref('')
  // 首页被 KeepAlive 缓存，切去其他页面后停止轮询，返回时立即重查。
  const active = ref(true)
  onActivated(() => (active.value = true))
  onDeactivated(() => (active.value = false))
  const storageKey = computed(() => 'panmi-notice-closed:' + (session.user?.id || 'guest'))
  const notice = computed(() => {
    const item = latest.value
    if (item && item.publishedAt + ':' + item.id > dismissed.value) return item
  })

  function close() {
    const item = notice.value
    if (!item) return
    dismissed.value = item.publishedAt + ':' + item.id
    write(storageKey.value, dismissed.value)
    // 本地立即生效；登录用户额外同步账号，不改变铃铛中的消息已读状态。
    if (session.user) dismissNotice(item.id).catch(() => {})
  }

  watch(
    [storageKey, active],
    ([key, enabled], _, cleanup) => {
      if (!enabled) return
      dismissed.value = read(key) || ''
      if (seen?.key !== key) latest.value = undefined
      let pending: AbortController | undefined
      async function refresh() {
        pending?.abort()
        if (document.hidden) return
        pending = new AbortController()
        const { signal } = pending
        try {
          const result = await withCancellation([signal], 10000, getLatestNotice)
          if (signal.aborted) return
          // 首屏由页头查询计数，仅公告发生变化时再静默同步。
          if (session.user && seen?.key === key && seen.id !== result.notice?.id) session.inboxRevision++
          seen = { key, id: result.notice?.id }
          latest.value = result.notice
        } catch {
          // 公告服务暂时不可用时保留已有内容，不阻塞搜索或首次访问提示。
          if (!signal.aborted && latest.value === undefined) latest.value = null
        }
      }
      function sync(event: StorageEvent) {
        if (event.key === key && event.newValue) dismissed.value = event.newValue
        if (event.key === 'panmi-notices-updated') refresh()
      }
      refresh()
      const timer = window.setInterval(refresh, 30000)
      document.addEventListener('visibilitychange', refresh)
      window.addEventListener('storage', sync)
      cleanup(() => {
        pending?.abort()
        window.clearInterval(timer)
        document.removeEventListener('visibilitychange', refresh)
        window.removeEventListener('storage', sync)
      })
    },
    { immediate: true },
  )

  return { notice, close, ready: computed(() => latest.value !== undefined) }
}

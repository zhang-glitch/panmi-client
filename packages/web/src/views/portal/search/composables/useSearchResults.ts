import { ref, type Ref, watch, onBeforeUnmount } from 'vue'
import { ApiError, type Resource } from '@panmi/shared'
import { searchResources, type SearchQuery } from '@/api/search'
import { useSearchUpdates } from './useSearchUpdates'
import { errorMessage } from '@/api/http'

export function useSearchResults(query: SearchQuery, sentinel: Readonly<Ref<HTMLElement | null>>) {
  const rows = ref<Resource[]>([])
  const cursor = ref('')
  const partial = ref(false)
  const loading = ref(false)
  const slow = ref(false)
  const error = ref('')

  let fetchedAt = 0
  const updates = useSearchUpdates(query, (page) => {
    // 等新快照第一页成功后统一替换。失败时原游标、滚动位置和结果仍然可用。
    rows.value = page.items
    cursor.value = page.nextCursor || ''
    partial.value = !!page.partial
    error.value = ''
    fetchedAt = Date.now()
    window.scrollTo(0, 0)
  })
  // 服务端游标有效期五分钟，续页不延长首批结果在本地的复用期限。
  const expired = () => Date.now() - fetchedAt >= 300000
  let controller: AbortController | undefined
  onBeforeUnmount(() => controller?.abort())
  // 换条件时取消旧请求。续页失败保留已有结果，游标失效时重试从首页开始。
  async function load(reset = false, retain = false) {
    if (reset) {
      updates.stop()
      controller?.abort()
      if (!retain) rows.value = []
      cursor.value = ''
      partial.value = false
    } else if (loading.value || updates.applying.value) return
    const current = new AbortController()
    controller = current
    const { signal } = current
    loading.value = true
    slow.value = false
    error.value = ''
    const timer = setTimeout(() => {
      slow.value = true
    }, 4000)

    // 配置允许的最长聚合窗口为 30 秒，再预留传输时间。超时仍可原游标重试。
    const deadline = setTimeout(() => {
      current.abort()
      if (reset) rows.value = []
      loading.value = false
      error.value = '搜索超时，请重试'
    }, 35000)
    function clearTimers() {
      clearTimeout(timer)
      clearTimeout(deadline)
    }
    signal.addEventListener('abort', clearTimers, { once: true })

    try {
      const page = await searchResources(query, cursor.value, signal)
      if (signal.aborted) return
      if (reset) {
        fetchedAt = Date.now()
        if (page.supplement) void updates.check(page.supplement)
      }
      if (reset) rows.value = page.items
      else rows.value.push(...page.items)
      partial.value ||= !!page.partial
      cursor.value = page.nextCursor || ''
    } catch (e) {
      if (!signal.aborted) {
        if (reset) rows.value = []
        error.value = errorMessage(e)
        if (e instanceof ApiError && e.code === 'CURSOR_INVALID') cursor.value = ''
      }
    } finally {
      clearTimers()
      if (!signal.aborted) loading.value = false
    }
  }
  watch(sentinel, (el, _, cleanup) => {
    if (!el) return
    // 浏览器不支持自动触底时仍保留手动加载按钮。
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && cursor.value && !error.value) load()
      },
      { rootMargin: '150px' },
    )
    observer.observe(el)
    cleanup(() => observer.disconnect())
  })

  return { updates, expired, rows, partial, loading, slow, error, cursor, load }
}

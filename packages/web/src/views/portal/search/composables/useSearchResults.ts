import { computed, ref, shallowRef, type Ref, watch, onBeforeUnmount } from 'vue'
import { ApiError, type Resource } from '@panmi/shared'
import { searchResources, type SearchPage, type SearchQuery } from '@/api/search'
import { snapshotLifetime, useSearchRefresh } from './useSearchRefresh'
import { useSearchUpdates } from './useSearchUpdates'
import { errorMessage } from '@/api/http'

// 游标、补搜票据和个人解锁状态都不是搜索内容。只比较首页可见字段和顺序。
const fields = ['id', 'title', 'type', 'source', 'sizeBytes', 'publishedAt'] as const

export function useSearchResults(query: SearchQuery, sentinel: Readonly<Ref<HTMLElement | null>>) {
  // 单条摘要只读，分页时只替换数组，不为每个字段建立响应式代理。
  const pages = shallowRef<Resource[][]>([])
  const rows = computed(() => pages.value.flat())
  const cursor = ref('')
  const partial = ref(false)
  const loading = ref(false)
  const slow = ref(false)
  const error = ref('')

  let fetchedAt = 0
  let invalidCursor = false
  function replace(page: SearchPage, at = Date.now()) {
    invalidCursor = false
    pages.value = page.items.length ? [page.items] : []
    cursor.value = page.nextCursor || ''
    partial.value = !!page.partial
    error.value = ''
    fetchedAt = at
  }
  const updates = useSearchUpdates(query, (page) => {
    replace(page)
    window.scrollTo(0, 0)
  })
  function compare(page: SearchPage, at: number) {
    const [first] = pages.value
    const deep = pages.value.length > 1
    if (
      !first ||
      first.length !== page.items.length ||
      first.some((row, i) => fields.some((key) => row[key] !== page.items[i][key])) ||
      !!page.nextCursor !== (deep || invalidCursor || !!cursor.value)
    )
      return 'ready'

    // 新首页的游标只能接第二页。多页列表继续使用自身的末页游标，服务端明确拒绝后才提供重开入口。
    if (deep && invalidCursor) return 'restart'
    if (!deep) replace(page, at)
    else fetchedAt = at
    return 'same'
  }
  const refresh = useSearchRefresh(query, compare, replace)
  function renew() {
    updates.stop()
    fetchedAt = 0
    error.value = ''
    return refresh.check()
  }
  // 服务端游标有效期五分钟，续页不延长首批结果在本地的复用期限。
  const expired = () => Date.now() - fetchedAt >= snapshotLifetime
  let controller: AbortController | undefined
  onBeforeUnmount(() => controller?.abort())
  // 换条件时取消旧请求。续页失败保留已有结果，游标失效时重试从首页开始。
  async function load(reset = false, retain = false) {
    if (reset) {
      refresh.stop()
      updates.stop()
      controller?.abort()
      if (!retain) pages.value = []
      cursor.value = ''
      partial.value = false
    } else if (loading.value || updates.applying.value || refresh.state.value) return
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
      if (reset) pages.value = []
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
        replace(page)
        if (page.supplement) void updates.check(page.supplement)
      } else {
        if (page.items.length) pages.value = [...pages.value, page.items]
        partial.value ||= !!page.partial
        cursor.value = page.nextCursor || ''
      }
    } catch (e) {
      if (!signal.aborted) {
        if (reset) pages.value = []
        error.value = errorMessage(e)
        if (e instanceof ApiError && e.code === 'CURSOR_INVALID') {
          invalidCursor = true
          cursor.value = ''
        }
      }
    } finally {
      clearTimers()
      if (!signal.aborted) loading.value = false
    }
  }
  watch([sentinel, refresh.state], ([el, renewal], _, cleanup) => {
    if (!el || renewal) return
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

  return { updates, refresh, renew, expired, rows, pages, partial, loading, slow, error, cursor, load }
}

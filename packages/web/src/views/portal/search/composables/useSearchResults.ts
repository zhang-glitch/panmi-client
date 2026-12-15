import { ref, type Ref, watch, onBeforeUnmount } from 'vue'
import { ApiError, type Resource } from '@panmi/shared'
import { searchResources, type SearchQuery } from '@/api/search'
import { errorMessage } from '@/api/http'

export function useSearchResults(query: SearchQuery, sentinel: Readonly<Ref<HTMLElement | null>>) {
  const rows = ref<Resource[]>([])
  const cursor = ref('')
  const partial = ref(false)
  const loading = ref(false)
  const slow = ref(false)
  const error = ref('')

  let controller: AbortController | undefined
  onBeforeUnmount(() => controller?.abort())
  // 换条件时取消旧请求。续页失败保留已有结果，游标失效时重试从首页开始。
  async function load(reset = false) {
    if (reset) {
      controller?.abort()
      rows.value = []
      cursor.value = ''
      partial.value = false
    } else if (loading.value) return
    controller = new AbortController()
    const { signal } = controller
    loading.value = true
    slow.value = false
    error.value = ''
    const timer = setTimeout(() => {
      slow.value = true
    }, 4000)

    signal.addEventListener('abort', () => clearTimeout(timer), { once: true })

    try {
      const page = await searchResources(query, cursor.value, signal)
      if (signal.aborted) return
      rows.value.push(...page.items)
      partial.value ||= !!page.partial
      cursor.value = page.nextCursor || ''
    } catch (e) {
      if (!signal.aborted) {
        error.value = errorMessage(e)
        if (e instanceof ApiError && e.code === 'CURSOR_INVALID') cursor.value = ''
      }
    } finally {
      clearTimeout(timer)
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

  return { rows, partial, loading, slow, error, cursor, load }
}

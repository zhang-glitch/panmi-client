import { ref, computed, watch } from 'vue'
import { type Tool, getTools } from '@/api/tools'
import { errorMessage } from '@/api/http'
import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'

/** 只有连续输入关键词时防抖。同一次筛选的所有分页共用取消信号。 */
export function useToolsCatalog() {
  const site = useSiteStore()
  const session = useSessionStore()
  const tag = ref('')
  const tags = computed(() => site.config?.tools.suggestedTags ?? [])
  const categories = computed(() => [
    { code: '', label: '全部' },
    ...(site.config?.tools.categories ?? []),
  ])
  const keyword = ref('')
  const category = ref('')
  const rows = ref<Tool[]>([])
  const loading = ref(false)
  const showProgress = ref(false)
  const error = ref('')
  const cursor = ref('')
  const warning = ref('')
  const revision = ref(0)
  let controller: AbortController
  watch(
    [revision, keyword, category, tag, () => session.user?.id],
    (current, previous, cleanup) => {
      controller = new AbortController()
      const initial = !previous?.length
      const switched = !initial && (current[2] !== previous[2] || current[3] !== previous[3])
      const typing = !initial && !switched && current[1] !== previous[1]
      if (current[4] !== previous?.[4]) rows.value = []
      cursor.value = error.value = warning.value = ''
      loading.value = true
      showProgress.value = !typing
      const timer = setTimeout(() => fetchPage(switched), typing ? 200 : 0)
      cleanup(() => {
        controller.abort()
        clearTimeout(timer)
      })
    },
    { immediate: true },
  )
  function load() {
    if (!loading.value) return fetchPage()
  }
  async function fetchPage(switched = false) {
    const { signal } = controller
    const more = !!cursor.value
    const spinner = showProgress.value
      ? undefined
      : setTimeout(() => {
          if (!signal.aborted) showProgress.value = true
        }, 250)
    loading.value = true
    error.value = ''
    try {
      const request = getTools(keyword.value, category.value, tag.value, cursor.value, signal)
      // 切换筛选时立即请求，给本地缓存命中也留一小段可见反馈，避免 Logo 闪烁。
      const page = switched
        ? (await Promise.all([request, new Promise((resolve) => setTimeout(resolve, 180))]))[0]
        : await request
      if (signal.aborted) return
      if (more) rows.value.push(...page.items)
      else rows.value = page.items
      cursor.value = page.nextCursor || ''
      if (page.partial) warning.value = '仅显示部分结果'
    } catch (e) {
      if (signal.aborted) return
      if (e instanceof ApiError && e.code === 'CURSOR_INVALID') {
        rows.value = []
        cursor.value = warning.value = ''
      }
      error.value =
        !more && rows.value.length ? '更新失败，仍显示上次结果。' + errorMessage(e) : errorMessage(e)
    } finally {
      clearTimeout(spinner)
      if (!signal.aborted) {
        loading.value = false
        showProgress.value = false
      }
    }
  }

  function clear() {
    keyword.value = category.value = tag.value = ''
  }
  return {
    refresh: () => revision.value++,
    clear,
    tag,
    tags,
    categories,
    keyword,
    category,
    rows,
    loading,
    showProgress,
    warning,
    error,
    cursor,
    load,
  }
}

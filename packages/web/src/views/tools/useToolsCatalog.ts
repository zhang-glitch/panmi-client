import { ref, computed, watch } from 'vue'
import { type Tool, getTools } from '@/api/tools'
import { errorMessage } from '@/api/http'
import { useSiteStore } from '@/stores/site'

/** 关键词和分类共用防抖窗口。同一次筛选的所有分页共用取消信号。 */
export function useToolsCatalog() {
  const site = useSiteStore()
  const categories = computed(() => [
    { code: '', label: '全部' },
    ...(site.config?.tools.categories ?? []),
  ])
  const keyword = ref('')
  const category = ref('')
  const rows = ref<Tool[]>([])
  const loading = ref(false)
  const error = ref('')
  const cursor = ref('')
  const warning = ref('')
  let controller: AbortController
  watch(
    [keyword, category],
    (_, __, cleanup) => {
      controller = new AbortController()
      rows.value = []
      cursor.value = error.value = warning.value = ''
      loading.value = true
      const timer = setTimeout(fetchPage, 200)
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
  async function fetchPage() {
    const { signal } = controller
    loading.value = true
    error.value = ''
    try {
      const page = await getTools(keyword.value, category.value, cursor.value, signal)
      if (signal.aborted) return
      rows.value.push(...page.items)
      cursor.value = page.nextCursor || ''
      if (page.partial) warning.value = '仅显示部分结果'
    } catch (e) {
      if (!signal.aborted) error.value = errorMessage(e)
    } finally {
      if (!signal.aborted) loading.value = false
    }
  }

  return { categories, keyword, category, rows, loading, warning, error, cursor, load }
}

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
  const tags = computed(() => {
    const list = site.config?.tools.suggestedTags ?? []
    return tag.value && !list.includes(tag.value) ? [tag.value, ...list] : list
  })
  const sort = ref('latest')
  const total = ref<number>()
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
  // 只记录本次查询发出后完成的收藏变更，避免迟到的列表覆盖新状态或额外重查首页。
  const changes = new Map<string, boolean>()
  watch(
    () => session.favoriteChange,
    (event) => {
      if (!event) return
      const tool = rows.value.find((row) => row.id === event.id)
      if (tool) tool.isFavorite = event.favorite
      if (loading.value) changes.set(event.id, event.favorite)
    },
    { flush: 'sync' },
  )
  watch(
    [revision, keyword, category, tag, () => session.user?.id, sort, () => session.catalogRevision],
    (current, previous, cleanup) => {
      controller = new AbortController()
      const initial = !previous?.length
      const switched = !initial && (current[2] !== previous[2] || current[3] !== previous[3])
      const typing = !initial && !switched && current[1] !== previous[1]
      if (current[4] !== previous?.[4]) rows.value = []
      total.value = undefined
      cursor.value = error.value = warning.value = ''
      loading.value = true
      showProgress.value = !rows.value.length && !typing
      const timer = setTimeout(() => fetchPage(), typing ? 200 : 0)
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
    changes.clear()
    const more = !!cursor.value
    const spinner = showProgress.value
      ? undefined
      : setTimeout(() => {
          if (!signal.aborted) showProgress.value = true
        }, 250)
    loading.value = true
    error.value = ''
    try {
      const page = await getTools(
        keyword.value,
        category.value,
        tag.value,
        cursor.value,
        signal,
        sort.value,
      )
      if (signal.aborted) return
      for (const tool of page.items) {
        const favorite = changes.get(tool.id)
        if (favorite !== undefined) tool.isFavorite = favorite
      }
      if (more) {
        const existing = new Set(rows.value.map((tool) => tool.id))
        rows.value.push(...page.items.filter((tool) => !existing.has(tool.id)))
      } else {
        rows.value = page.items
        total.value = page.total
      }
      cursor.value = page.nextCursor || ''
      if (page.partial) warning.value = '仅显示部分结果'
    } catch (e) {
      if (signal.aborted) return
      if (e instanceof ApiError && e.code === 'CURSOR_INVALID') {
        total.value = undefined
        rows.value = []
        cursor.value = warning.value = ''
      }
      error.value =
        !more && rows.value.length ? '更新失败，仍显示上次结果。' + errorMessage(e) : errorMessage(e)
    } finally {
      clearTimeout(spinner)
      if (!signal.aborted) {
        changes.clear()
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
    sort,
    total,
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

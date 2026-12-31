import { ref, computed, watch, onScopeDispose } from 'vue'
import { type Tool, type CategoryCount, getTools } from '@/api/tools'
import { errorMessage } from '@/api/http'
import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { useSiteStore } from '@/stores/site'

/** 只有连续输入关键词时防抖。同一次筛选的所有分页共用取消信号。 */
export function useToolsCatalog() {
  const site = useSiteStore()
  const session = useSessionStore()
  const selectedTags = ref<string[]>([])
  function toggleTag(label: string) {
    const current = selectedTags.value
    selectedTags.value = current.includes(label)
      ? current.filter((tag) => tag !== label)
      : [...current, label]
  }
  const tags = computed(() => {
    const list = site.config?.tools.suggestedTags ?? []
    // 卡片可能带有建议词以外的标签，选中后仍须能在筛选栏取消。
    return [...selectedTags.value.filter((tag) => !list.includes(tag)), ...list]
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
  const compact = ref(window.innerWidth <= 720)
  function resize() {
    compact.value = window.innerWidth <= 720
  }
  window.addEventListener('resize', resize)
  onScopeDispose(() => window.removeEventListener('resize', resize))
  // 搜索和分类详情始终查询完整可见范围。仅在分组模式跨过断点时重新读取预览。
  const preview = computed(() =>
    category.value || keyword.value || selectedTags.value.length ? undefined : compact.value ? 3 : 6,
  )
  const counts = ref<CategoryCount[]>()
  const grouped = ref(false)
  const navigation = computed(() => {
    const totals = new Map(counts.value?.map((item) => [item.category, item.total]))
    const all = counts.value?.reduce((sum, item) => sum + item.total, 0)
    const list = categories.value.map(({ code, label }) => ({
      code,
      label: code ? label : '全部分类',
      count: code && counts.value ? (totals.get(code) ?? 0) : all,
    }))
    // 停用分类不再接受投稿，已公开的旧工具依然可查。
    const configured = new Set(list.map((item) => item.code))
    for (const [code, count] of totals)
      if (!configured.has(code)) list.push({ code, label: code, count })
    return list
  })
  const sections = computed(() => {
    if (!grouped.value) return [{ code: '', label: '', count: total.value, items: rows.value }]
    const buckets = new Map<string, Tool[]>()
    for (const tool of rows.value) {
      const bucket = buckets.get(tool.category)
      if (bucket) bucket.push(tool)
      else buckets.set(tool.category, [tool])
    }
    return navigation.value.flatMap((item) => {
      const items = buckets.get(item.code)
      return items ? [{ ...item, items }] : []
    })
  })
  const loading = ref(false)
  const showProgress = ref(false)
  const error = ref('')
  const cursor = ref('')
  const paged = ref(false)
  const warning = ref('')
  const revision = ref(0)
  let controller: AbortController
  let previewRequest: AbortSignal | undefined
  // 同一轮查询增量去重，避免每次续页遍历整张响应式列表。
  const seenIds = new Set<string>()
  const seenCursors = new Set<string>()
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
  // 分类总数与关键词、排序无关，切换筛选时复用在途请求。返回分组或再次发布才取消。
  watch([() => session.catalogRevision, preview], ([version, limit], [previous], cleanup) => {
    // 首次预览尚未返回就进入分类时，原列表请求会被取消，需单独补齐计数。
    if (limit || (version === previous && (counts.value || !previewRequest))) return
    const request = new AbortController()
    cleanup(() => request.abort())
    counts.value = undefined
    void refreshCounts(request.signal)
  })
  watch(
    [
      revision,
      keyword,
      category,
      selectedTags,
      () => session.user?.id,
      sort,
      () => session.catalogRevision,
      preview,
    ],
    (current, previous, cleanup) => {
      controller = new AbortController()
      const initial = !previous?.length
      const switched = !initial && (current[2] !== previous[2] || current[3] !== previous[3])
      const typing = !initial && !switched && current[1] !== previous[1]
      if (current[4] !== previous?.[4]) rows.value = []
      total.value = undefined
      cursor.value = error.value = warning.value = ''
      paged.value = false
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
  async function refreshCounts(signal: AbortSignal) {
    // 计数不可用时不影响当前列表，也不让迟到的响应覆盖下一次查询。
    const page = await getTools('', '', [], '', signal, 'latest', 3).catch(() => undefined)
    if (!signal.aborted) counts.value = page?.groups
  }
  function load() {
    if (!loading.value && (cursor.value || error.value)) return fetchPage()
  }
  async function fetchPage() {
    const { signal } = controller
    changes.clear()
    const more = !!cursor.value
    const limit = more ? undefined : preview.value
    if (limit) previewRequest = signal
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
        selectedTags.value,
        cursor.value,
        signal,
        sort.value,
        limit,
      )
      if (signal.aborted) return
      if (!more) {
        seenIds.clear()
        seenCursors.clear()
      }
      const items = page.items.filter((tool) => {
        if (seenIds.has(tool.id)) return false
        seenIds.add(tool.id)
        const favorite = changes.get(tool.id)
        if (favorite !== undefined) tool.isFavorite = favorite
        return true
      })
      if (more) {
        rows.value.push(...items)
      } else {
        rows.value = items
        total.value = page.total
        grouped.value = !!page.groups
        if (page.groups) counts.value = page.groups
      }
      // 续页会自动触发，异常游标不能引发循环请求。
      const next = page.nextCursor || ''
      paged.value = more
      const repeated = seenCursors.has(next)
      cursor.value = repeated ? '' : next
      if (cursor.value) seenCursors.add(cursor.value)
      if (page.partial || repeated) warning.value = '仅显示部分结果'
      if (!cursor.value) {
        seenIds.clear()
        seenCursors.clear()
      }
    } catch (e) {
      if (signal.aborted) return
      // 只有能从同一游标续页时，已加载的工具才属于本次查询。
      if (!more || (e instanceof ApiError && e.code === 'CURSOR_INVALID')) {
        rows.value = []
        total.value = undefined
        grouped.value = paged.value = false
        if (limit) counts.value = undefined
        cursor.value = warning.value = ''
        seenIds.clear()
        seenCursors.clear()
      }
      error.value = errorMessage(e)
    } finally {
      if (previewRequest === signal) previewRequest = undefined
      clearTimeout(spinner)
      if (!signal.aborted) {
        changes.clear()
        loading.value = false
        showProgress.value = false
      }
    }
  }

  function clear() {
    keyword.value = category.value = ''
    selectedTags.value = []
  }
  return {
    refresh: () => revision.value++,
    clear,
    sort,
    total,
    selectedTags,
    toggleTag,
    tags,
    categories,
    navigation,
    sections,
    grouped,
    counts,
    keyword,
    category,
    rows,
    loading,
    showProgress,
    warning,
    error,
    cursor,
    paged,
    load,
  }
}

import { computed, ref, shallowRef, type Ref, onBeforeUnmount } from 'vue'
import { useAutoPage } from '@/modules/records/useAutoPage'
import { cursorGuard, pageItems } from '@/modules/records/cursorGuard'
import { ApiError, type Resource } from '@panmi/shared'
import { searchResources, type SearchPage, type SearchQuery } from '@/api/search'
import { snapshotLifetime, useSearchRefresh } from './useSearchRefresh'
import { useSearchUpdates } from './useSearchUpdates'
import { errorMessage } from '@/api/http'

// 游标、任务凭证和个人解锁状态都不是搜索内容。只比较首页可见字段和顺序。
const fields = ['id', 'title', 'type', 'source', 'sizeBytes', 'publishedAt'] as const

export function useSearchResults(
  query: SearchQuery,
  sentinel: Readonly<Ref<HTMLElement | null>>,
  driveOrder: () => string[] = () => [],
) {
  // 单条摘要只读，分页时只替换数组，不为每个字段建立响应式代理。
  const pages = shallowRef<Resource[][]>([])
  const rows = computed(() => pages.value.flat())
  const cursor = ref('')
  const advance = cursorGuard()
  const unique = pageItems<Resource>()
  const partial = ref(false)
  const loading = ref(false)
  const slow = ref(false)
  const error = ref('')
  const total = ref<number>()
  const typeCounts = shallowRef<Record<string, number>>()
  const grouped = ref(false)
  const filtering = ref(false)
  const running = ref(false)
  const groupOrder = ref<string[]>([])
  const waiting = ref(false)
  // 只保留当前身份、当前关键词最近 8 种筛选的第一页，最多 160 条摘要。
  // 同一轮的凭证不会因筛选续期，游标、任务凭证和用户授权不写入 URL 或持久缓存。
  const memo = new Map<string, { page: SearchPage; at: number }>()
  const key = () => JSON.stringify([query.range, query.sort, query.type[0]])
  let snapshot: string | undefined
  let snapshotAt = 0
  let countRange: SearchQuery['range']
  function forget() {
    memo.clear()
    updates.stop()
    running.value = waiting.value = false
    snapshot = undefined
    total.value = typeCounts.value = undefined
  }

  let fetchedAt = 0
  let invalidCursor = false
  function remember(requested: string, page: SearchPage, at: number) {
    if (!page.snapshot || page.snapshot !== snapshot) {
      forget()
      snapshotAt = at
      snapshot = page.snapshot
    }
    if (snapshot && !page.running) {
      memo.set(requested, { page, at })
      if (memo.size > 8) memo.delete(memo.keys().next().value!)
    }
  }
  function replace(page: SearchPage, at = Date.now()) {
    remember(key(), page, at)
    countRange = query.range
    grouped.value = !!page.grouped
    groupOrder.value = []
    running.value = !!page.running
    waiting.value = false
    if (page.running && page.snapshot) updates.start(page.snapshot)
    else updates.stop()
    typeCounts.value = page.typeCounts
    total.value = page.total
    invalidCursor = false
    const items = unique(page.items, true, page.nextCursor)
    pages.value = items.length ? [items] : []
    cursor.value = advance('', page.nextCursor)
    partial.value = !!page.partial
    error.value = ''
    // 筛选只换了第一页，同一轮快照仍从首次取得时开始计时。
    fetchedAt = snapshotAt
  }
  function removeHidden(ids?: string[]) {
    if (!ids?.length) return
    memo.clear()
    const removed = new Set(ids)
    pages.value = pages.value
      .map((list) => list.filter((row) => !removed.has(row.id)))
      .filter((list) => list.length)
  }
  const updates = useSearchUpdates(
    query,
    (page) => {
      running.value = waiting.value = false
      memo.clear()
      partial.value = !!page.partial
      typeCounts.value = page.typeCounts
      total.value = page.total
      if (!rows.value.length) return replace(page)
      if (!grouped.value) {
        removeHidden(page.removed)
        if (!rows.value.length) return replace(page)
        if ((page.total ?? 0) <= rows.value.length) cursor.value = ''
        return
      }
      // 已浏览的预览不换位。新分类只追加，分组内最多补到三条。
      const current = rows.value.filter(
        (row) => page.typeCounts?.[row.type] && !page.removed?.includes(row.id),
      )
      const visible = new Set(current.map((row) => row.type))
      groupOrder.value = [...new Set([...driveOrder(), ...visible])].filter((code) => visible.has(code))
      for (const item of page.items) {
        if (current.some((row) => row.id === item.id)) continue
        if (current.filter((row) => row.type === item.type).length < 3) current.push(item)
      }
      pages.value = current.length ? [current] : []
    },
    () => {
      running.value = waiting.value = false
    },
  )
  function compare(page: SearchPage, at: number) {
    const [first] = pages.value
    const deep = pages.value.length > 1
    if (
      !first ||
      grouped.value !== !!page.grouped ||
      total.value !== page.total ||
      partial.value !== !!page.partial ||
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
  async function load(reset = false, retain = false, force = false): Promise<void> {
    if (reset) {
      // 首搜未返回时允许继续改条件，等拿到凭证后只执行最后一组筛选。
      if (retain && !force && loading.value && !snapshot && !cursor.value) return
      refresh.stop()
      updates.stop()
      controller?.abort()
      if (!retain || force) forget()
      const cached = memo.get(key())
      const now = Date.now()
      if (cached && !running.value && now - cached.at < 30000 && now - snapshotAt < snapshotLifetime) {
        loading.value = filtering.value = slow.value = false
        replace(cached.page, cached.at)
        return
      }
      filtering.value = !!snapshot
      total.value = undefined
      if (countRange !== query.range) typeCounts.value = undefined
      if (!retain) pages.value = []
      cursor.value = ''
      partial.value = false
    } else if (loading.value || refresh.state.value) return
    if (!reset && running.value) updates.page(true)
    const requested = key()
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
      filtering.value = false
      loading.value = false
      error.value = '搜索超时，请重试'
    }, 35000)
    function clearTimers() {
      clearTimeout(timer)
      clearTimeout(deadline)
    }
    signal.addEventListener('abort', clearTimers, { once: true })

    try {
      const page = await searchResources(query, cursor.value, signal, reset ? snapshot : undefined)
      if (signal.aborted) return
      if (reset) {
        if (requested !== key()) {
          // 等待时用户已切换条件。保留原首屏供切回，但不能把它显示在新条件下。
          remember(requested, page, Date.now())
          current.abort()
          loading.value = false
          return load(true, true)
        }
        replace(page)
      } else {
        removeHidden(page.removed)
        const items = unique(page.items, false, page.nextCursor)
        if (items.length) pages.value = [...pages.value, items]
        cursor.value = advance(cursor.value, page.nextCursor)
        waiting.value = running.value && !items.length && !!page.running
        if (!page.running) {
          if (running.value) memo.clear()
          running.value = false
          updates.stop()
          if (page.total !== undefined) total.value = page.total
          if (page.typeCounts) typeCounts.value = page.typeCounts
        }
        partial.value = !!page.partial
      }
    } catch (e) {
      if (!signal.aborted) {
        if (reset) pages.value = []
        error.value = errorMessage(e)
        if (e instanceof ApiError && e.code === 'CURSOR_INVALID') {
          // 首屏凭证被拒后，手动重试必须发起新搜索。续页失败仍保留当前列表。
          if (reset) forget()
          else memo.clear()
          updates.stop()
          running.value = waiting.value = false
          invalidCursor = true
          cursor.value = ''
        }
      }
    } finally {
      clearTimers()
      if (controller === current && !reset && running.value) updates.page(false)
      if (!signal.aborted) loading.value = filtering.value = false
    }
  }
  useAutoPage(
    sentinel,
    () => load(),
    () => !!refresh.state.value || !cursor.value || !!error.value || loading.value || waiting.value,
  )

  return {
    running,
    groupOrder,
    refresh,
    renew,
    expired,
    rows,
    pages,
    total,
    typeCounts,
    grouped,
    filtering,
    partial,
    loading,
    slow,
    error,
    cursor,
    load,
    forget,
  }
}

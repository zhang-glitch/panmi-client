import { computed, ref, shallowReactive, shallowRef, type Ref, onBeforeUnmount } from 'vue'
import { useAutoPage } from '@/modules/records/useAutoPage'
import { cursorGuard, pageItems } from '@/modules/records/cursorGuard'
import { ApiError, SearchSession, type Resource } from '@panmi/shared'
import { searchResources, type SearchPage, type SearchQuery } from '@/api/search'
import { useSearchRefresh } from './useSearchRefresh'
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
  const paged = ref(false)
  const advance = cursorGuard()
  const unique = pageItems<Resource>()
  // 只索引单盘分页。累计下架列表通常与当前页无交集，不需要逐页重建。
  const pageById = new Map<string, Resource[]>()
  function indexPage(items: Resource[]) {
    for (const item of items) pageById.set(item.id, items)
  }
  const partial = ref(false)
  const loading = ref(false)
  const slow = ref(false)
  const error = ref('')
  const total = ref<number>()
  const typeCounts = shallowRef<Record<string, number>>()
  const grouped = ref(false)
  const filtering = ref(false)
  const session = shallowReactive(new SearchSession())
  const running = computed(() => session.phase === 'running')
  const interrupted = computed(() => session.interrupted)
  const groupOrder = ref<string[]>([])
  const waiting = ref(false)
  // 切换条件只复用签名凭证，已访问的分类也重新核对实时数量、可见性与授权。
  const key = () => JSON.stringify([query.range, query.sort, query.type[0]])
  let snapshot: string | undefined
  // 快照与游标沿用服务端同一个到期时间。多页预检只更新检查时间，不能给旧游标续期。
  let checkedUntil = 0
  const expired = () => session.clock.now() >= checkedUntil
  const ticketExpired = () => session.expired
  let countRange: SearchQuery['range']
  function forget() {
    updates.stop()
    waiting.value = false
    snapshot = undefined
    session.clear()
    checkedUntil = 0
    total.value = typeCounts.value = undefined
  }

  let renewedForPaging = false
  let invalidCursor = false
  let failedPage = false
  function invalidate(message: string) {
    updates.stop()
    waiting.value = false
    invalidCursor = !!cursor.value
    snapshot = undefined
    session.clear('expired')
    checkedUntil = 0
    cursor.value = ''
    error.value = message
  }
  function remember(page: SearchPage, deadline = session.clock.now() + page.remainingMs) {
    if (snapshot && snapshot === page.snapshot) session.receive(page)
    else session.begin(page, deadline)
    checkedUntil = session.expiresAt
    snapshot = page.snapshot
  }
  function replace(page: SearchPage, deadline?: number, order: string[] = []) {
    remember(page, deadline)
    countRange = query.range
    grouped.value = !!page.grouped
    groupOrder.value = order
    waiting.value = false
    typeCounts.value = page.typeCounts
    total.value = page.total
    invalidCursor = false
    failedPage = false
    const items = unique(page.items, true, page.nextCursor)
    pageById.clear()
    if (!page.grouped) indexPage(items)
    pages.value = items.length ? [items] : []
    cursor.value = advance('', page.nextCursor)
    paged.value = false
    partial.value = !!page.partial
    error.value = ''
    if (page.running && page.snapshot) updates.start(page.snapshot)
    else updates.stop()
  }
  function removeHidden(ids?: string[]) {
    if (!ids?.length) return
    const touched = new Set<Resource[]>()
    for (const id of ids) {
      const page = pageById.get(id)
      if (!page) continue
      touched.add(page)
      pageById.delete(id)
    }
    if (!touched.size) return
    pages.value = pages.value
      .map((list) => {
        if (!touched.has(list)) return list
        const kept = list.filter((row) => pageById.has(row.id))
        indexPage(kept)
        return kept
      })
      .filter((list) => list.length)
  }
  const updates = useSearchUpdates(
    query,
    (page) => {
      const unchanged = page.progressVersion && page.progressVersion === session.progressVersion
      session.receive(page)
      checkedUntil = session.expiresAt
      // 版本命中时仍接收期限与运行状态，不重建预览和分类数组。
      if (page.running && (!page.typeCounts || (unchanged && !page.items.length))) return
      // 同一轮可能既新增又下架，先移除旧行，再按剩余行数决定是否恢复触底加载。
      if (!grouped.value) removeHidden(page.removed)
      if (!page.running || (page.total ?? 0) > rows.value.length) waiting.value = false
      partial.value = !!page.partial
      typeCounts.value = page.typeCounts
      total.value = page.total
      if (!rows.value.length && !page.running) return replace(page, session.expiresAt)
      if (!grouped.value) {
        if (!page.running && (page.total ?? 0) <= rows.value.length) {
          // 仅在终态明确覆盖全部可见行时撤销旧的续页错误。
          if (failedPage && page.total === rows.value.length) {
            failedPage = false
            error.value = ''
          }
          if (!failedPage) cursor.value = ''
        }
        return
      }
      // 已浏览的预览不换位。新分类只追加，分组内最多补到三条。
      const current = rows.value.filter(
        (row) => page.typeCounts?.[row.type] && !page.removed?.includes(row.id),
      )
      const visible = new Set(current.map((row) => row.type))
      groupOrder.value = [...new Set([...groupOrder.value, ...driveOrder(), ...visible])].filter(
        (code) => visible.has(code),
      )
      for (const item of page.items) {
        if (current.some((row) => row.id === item.id)) continue
        if (current.filter((row) => row.type === item.type).length < 3) current.push(item)
      }
      pages.value = current.length ? [current] : []
    },
    session,
    (invalid) => {
      if (invalid) return invalidate(invalid)
      // 网络超时只停止自动恢复，仍可手动尝试原游标。
      session.interrupt()
      waiting.value = !!cursor.value
    },
  )
  function compare(page: SearchPage, deadline: number) {
    const [first] = pages.value
    const deep = pages.value.length > 1
    if (
      !first ||
      grouped.value !== !!page.grouped ||
      (!grouped.value && (total.value !== page.total || partial.value !== !!page.partial)) ||
      first.length !== page.items.length ||
      !!page.nextCursor !== (deep || invalidCursor || !!cursor.value)
    )
      return 'ready'

    // 分组只比较各盘内的顺序。把新摘要对齐到原展示位置，保留补齐时追加的分类顺序。
    if (grouped.value) {
      const groups = new Map<string, Resource[]>()
      for (const row of page.items) {
        const list = groups.get(row.type)
        if (list) list.push(row)
        else groups.set(row.type, [row])
      }
      const aligned: Resource[] = []
      for (const row of first) {
        const next = groups.get(row.type)?.shift()
        if (!next || fields.some((key) => row[key] !== next[key])) return 'ready'
        aligned.push(next)
      }
      replace({ ...page, items: aligned }, deadline, groupOrder.value)
      return 'same'
    }
    if (first.some((row, i) => fields.some((key) => row[key] !== page.items[i][key]))) return 'ready'

    // 新首页只能接第二页。多页列表保留原位置，不能拼接另一轮的游标。
    if (deep && (invalidCursor || (cursor.value && ticketExpired()))) return 'restart'
    if (!deep) replace(page, deadline)
    else checkedUntil = deadline
    return 'same'
  }
  const refresh = useSearchRefresh(query, compare, replace, session.clock)
  function renew() {
    updates.stop()
    error.value = ''
    return refresh.check()
  }
  let controller: AbortController | undefined
  onBeforeUnmount(() => {
    controller?.abort()
    session.clear()
  })
  // 换条件时取消旧请求。续页失败保留已有结果，游标失效时重试从首页开始。
  async function load(reset = false, retain = false, force = false): Promise<void> {
    if (reset) {
      // 首搜未返回时允许继续改条件，等拿到凭证后只执行最后一组筛选。
      if (retain && !force && loading.value && !snapshot && !cursor.value) return
      renewedForPaging = false
      refresh.stop()
      updates.stop()
      controller?.abort()
      session.phase = 'idle'
      if (!retain || force || ticketExpired()) forget()
      filtering.value = !!snapshot
      total.value = undefined
      if (countRange !== query.range) typeCounts.value = undefined
      pageById.clear()
      if (!retain) pages.value = []
      cursor.value = ''
      partial.value = false
    } else if (loading.value || refresh.state.value) return
    else if (cursor.value && ticketExpired()) {
      invalidate('搜索结果已过期，请重试')
      // 观察点会重新进入视口。成功翻页前最多自动重查一次，避免反复请求首页。
      if (renewedForPaging) return
      renewedForPaging = true
      return renew()
    }
    if (!reset && (running.value || interrupted.value)) updates.page(true)
    const requested = key()
    const current = new AbortController()
    controller = current
    const { signal } = current
    loading.value = true
    slow.value = false
    failedPage = false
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
      failedPage = !reset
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
          // 等待时用户已切换条件。只保留任务凭证，再读取最新筛选。
          remember(page)
          current.abort()
          loading.value = false
          return load(true, true)
        }
        replace(page)
      } else {
        session.receive(page)
        checkedUntil = session.expiresAt
        removeHidden(page.removed)
        const items = unique(page.items, false, page.nextCursor)
        if (items.length) {
          indexPage(items)
          pages.value = [...pages.value, items]
        }
        cursor.value = advance(cursor.value, page.nextCursor)
        paged.value = true
        renewedForPaging = false
        waiting.value = running.value && !items.length && !!page.running
        if (!page.running) updates.stop()
        if (page.total !== undefined) total.value = page.total
        if (page.typeCounts) typeCounts.value = page.typeCounts
        partial.value = !!page.partial
      }
    } catch (e) {
      if (!signal.aborted) {
        if (reset) pages.value = []
        failedPage = !reset
        error.value = errorMessage(e)
        if (e instanceof ApiError && e.code === 'CURSOR_INVALID') {
          if (reset) forget()
          invalidate(error.value)
        }
      }
    } finally {
      clearTimers()
      if (controller === current && !reset) updates.page(false)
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
    interrupted,
    retryProgress: updates.retry,
    waiting,
    hasPagedRow: (id: string) => pageById.has(id),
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
    paged,
    load,
    forget,
  }
}

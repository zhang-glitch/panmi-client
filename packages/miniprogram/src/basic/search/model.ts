import type { Config } from '@panmi/shared'
import * as api from '../api'
import { message, present, type Render } from '../state'
const defaults = (): api.Filter => ({ types: [], range: 'all', sort: 'latest' })
const choices = {
  range: [
    { value: 'all', label: '全部时间' },
    { value: 'day', label: '一天内' },
    { value: 'week', label: '一周内' },
    { value: 'month', label: '一月内' },
  ],
  sort: [
    { value: 'latest', label: '最新' },
    { value: 'relevance', label: '相关度' },
  ],
}
type Row = Omit<ReturnType<typeof present>, 'title' | 'isUnlocked'> & { parts: string[] }
type Group = { code: string; label: string; count: number; indexes: number[] }

function shortcuts(drives: Config['panTypes'], selected: string[], counts?: Record<string, number>) {
  const tabs = drives.map(({ code, label }) => ({
    code,
    label: label.replace(/(.+)(网盘|云盘)$/, '$1'),
    selected: selected.includes(code),
    count: counts ? (counts[code] ?? 0) : '',
  }))
  const index = tabs.findIndex((tab) => tab.selected)
  return {
    tabs,
    anchor: 'drive-' + Math.max(index, 0),
    allSelected: !selected.length,
    total: counts ? Object.values(counts).reduce((sum, n) => sum + n, 0) : '',
  }
}

export const initial = {
  name: '盘觅',
  slogan: '',
  hot: [] as string[],
  drives: [] as Config['panTypes'],
  word: '',
  query: '',
  ...shortcuts([], []),
  choices,
  rangeIndex: 0,
  sortIndex: 0,
  matches: '' as number | '',
  groups: [] as Group[],
  rows: [] as Row[],
  loading: '' as '' | 'search' | 'more',
  homeReady: false,
  error: '',
  more: false,
  running: false,
  panel: false as false | 'filters' | keyof typeof choices,
  filtered: false,
  pendingFilter: false,
  draft: defaults(),
  checked: {} as Record<string, boolean>,
}
type Patch = Partial<typeof initial> & Partial<Record<`rows[${number}]`, Row>>

function advance(pages: Set<string>, next?: string) {
  return next && !pages.has(next) ? next : ''
}

export function searchModel(render: Render<Patch>) {
  let snapshot: string | undefined
  let counts: api.SearchPage['typeCounts']
  let pattern: RegExp
  // 索引只对应当前列表，翻页去重不再为每条新结果遍历所有旧记录。
  let positions = new Map<string, number>()
  let state = { ...initial },
    filter = defaults(),
    cursor = '',
    serial = 0,
    scope = api.identity()
  let homeFreshUntil = 0
  // 成功读取的请求游标同时记录页数。空字符串代表首页，失败的请求仍可重试。
  let loaded = new Set<string>()
  let syncing = false
  let retryPage = false
  let pending: api.SearchTask | undefined
  // 输入框清空后只暂存条件，当前结果的翻页、重试仍使用已提交的 filter。
  let pendingFilter: api.Filter | undefined
  function controls(next: api.Filter) {
    return {
      filtered: !!next.types.length || next.range !== 'all' || next.sort !== 'latest',
      ...shortcuts(state.drives, next.types, pendingFilter ? undefined : counts),
      rangeIndex: choices.range.findIndex((entry) => entry.value === next.range),
      sortIndex: choices.sort.findIndex((entry) => entry.value === next.sort),
    }
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  let polling: api.SearchTask | undefined
  let until = 0
  function pause() {
    clearTimeout(timer)
    polling?.request?.abort()
    polling = undefined
  }
  function schedule(delay = 2500) {
    pause()
    if (!snapshot || !state.running) return
    timer = setTimeout(async () => {
      const task: api.SearchTask = {}
      polling = task
      try {
        const page = await api.search(state.query, filter, '', task, snapshot, true)
        if (polling !== task || scope !== api.identity()) return
        if (!page.running) {
          const removed = new Set(page.removed)
          if (state.rows.every((row) => removed.has(row.id))) {
            loaded = new Set([''])
            cursor = page.nextCursor || ''
            const rows = page.items.map(rowFor)
            positions = new Map(rows.map((row, i) => [row.id, i]))
            paint({ running: false, rows, more: !!cursor, ...summary(page, rows) })
          } else if (state.groups.length) {
            const rows = state.rows.filter((row) => page.typeCounts?.[row.type] && !removed.has(row.id))
            for (const item of page.items) {
              if (
                !rows.some((row) => row.id === item.id) &&
                rows.filter((row) => row.type === item.type).length < 3
              )
                rows.push(rowFor(item))
            }
            paint({ running: false, rows, ...summary(page, rows, true) })
          } else {
            counts = page.typeCounts
            const rows = removed.size ? state.rows.filter((row) => !removed.has(row.id)) : state.rows
            if (rows !== state.rows) positions = new Map(rows.map((row, i) => [row.id, i]))
            if ((page.total ?? 0) <= rows.length) cursor = ''
            paint({
              running: false,
              ...(rows !== state.rows && { rows }),
              more: !!cursor,
              matches: page.total ?? '',
              ...controls(pendingFilter ?? filter),
            })
          }
          return
        }
      } catch (error) {
        if (polling === task && error instanceof api.ApiError && error.code === 'CURSOR_INVALID') {
          paint({ running: false })
          return
        }
        /* 静默保留已展示结果，任务期限内重试 */
      }
      if (polling !== task) return
      if (Date.now() < until) schedule()
      else paint({ running: false })
    }, delay)
  }
  function invalidate() {
    pause()
    ++serial
    pending?.request?.abort()
    pending = undefined
  }
  // 普通翻页和换号恢复共用取消逻辑。迟到的回调不能清掉新查询的任务句柄。
  async function pageAt(next: string) {
    const task: api.SearchTask = {}
    pending = task
    try {
      return await api.search(state.query, filter, next, task, snapshot)
    } finally {
      if (pending === task) pending = undefined
    }
  }
  // 输入与筛选只同步变化字段，避免每个按键都跨线程复制整张列表。
  const paint = (changes: Partial<typeof initial>) => {
    state = { ...state, ...changes }
    render(changes)
  }
  function draft(next: api.Filter) {
    paint({ draft: next, checked: Object.fromEntries(next.types.map((t) => [t, true])) })
  }
  function rowFor(item: api.SearchPage['items'][number]) {
    const { title, isUnlocked: _, ...row } = present(item, state.drives)
    return { ...row, parts: title.split(pattern) }
  }
  // 只在首屏构建分组。索引指向同一份行数据，续页只传变更的行。
  function summary(page: api.SearchPage, rows: Row[], preserve = false) {
    snapshot = page.snapshot
    counts = page.typeCounts
    const groups = new Map<string, Group>()
    if (page.grouped) {
      rows.forEach(({ type, label }, index) => {
        const group = groups.get(type) ?? { code: type, label, count: counts?.[type] ?? 0, indexes: [] }
        group.indexes.push(index)
        groups.set(type, group)
      })
    }
    return {
      groups: [
        ...new Set([
          ...(preserve ? state.groups.map((group) => group.code) : []),
          ...state.drives.map((d) => d.code),
          ...groups.keys(),
        ]),
      ].flatMap((code) => groups.get(code) ?? []),
      ...controls(pendingFilter ?? filter),
      matches: page.total ?? ('' as const),
    }
  }
  // 同一页只保留最后一次查询，分页重试沿用该页游标。返回时不重置原生滚动位置。
  async function fetchRows(append: boolean) {
    const id = ++serial
    retryPage = false
    if (append) {
      // 翻页和轮询只保留一个在途请求。续页可以直接交付最终数量和下架记录。
      pause()
      paint({ loading: 'more', error: '' })
    }
    try {
      const result = await pageAt(cursor)
      if (id !== serial) return
      const patch: Patch = {}
      const removed = new Set(result.removed)
      const rebuild = append && !!removed.size
      const rows = append
        ? rebuild
          ? state.rows.filter((row) => !removed.has(row.id))
          : state.rows
        : []
      if (rebuild) positions = new Map(rows.map((row, i) => [row.id, i]))
      for (const item of result.items) {
        const index = positions.get(item.id) ?? rows.length
        positions.set(item.id, index)
        const row = rowFor(item)
        rows[index] = row
        if (append && !rebuild) patch[`rows[${index}]`] = row
      }
      scope = api.identity()
      loaded.add(cursor)
      cursor = advance(loaded, result.nextCursor)
      // 筛选成功后一次性替换展示中的旧列表，续页只发送新增或更新的行。
      if (!append) until = Date.now() + 35000
      const changes = {
        running: !!result.running,
        ...((!append || rebuild) && { rows }),
        ...((!append || (!result.running && result.typeCounts)) && summary(result, rows)),
        loading: '' as const,
        more: !!cursor,
      }
      state = { ...state, ...changes }
      render({ ...patch, ...changes })
      schedule()
    } catch (error) {
      if (id !== serial) return
      if ((append || snapshot) && error instanceof api.ApiError && error.code === 'CURSOR_INVALID')
        return submit(state.query, 'recover')
      if (append) schedule()
      retryPage = append
      paint({ loading: '', error: message(error), ...(!append && { groups: [], rows: [] }) })
    }
  }
  function submit(value: string, mode: 'search' | 'filter' | 'recover' = 'search'): Promise<void> {
    const word = value.trim()
    const sameQuery = word === state.query
    // 改词后直接筛选，保留用户选定的条件，旧词的结果、计数和快照不能复用。
    const reuse = mode === 'filter' && sameQuery && scope === api.identity()
    pattern = new RegExp('(' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'iu')
    if (!reuse) {
      snapshot = undefined
      counts = undefined
    }
    cursor = ''
    positions.clear()
    loaded.clear()
    syncing = false
    invalidate()
    if (mode === 'search') {
      if (!word) filter = defaults()
      else if (pendingFilter) filter = pendingFilter
      else if (!sameQuery) filter = defaults()
    }
    if (mode !== 'recover') pendingFilter = undefined
    paint({
      // 游标失效时只重取当前结果，不覆盖用户刚输入的新词或关闭筛选面板。
      ...(mode !== 'recover' && { word, panel: false }),
      running: false,
      query: word,
      pendingFilter: !!pendingFilter,
      ...controls(pendingFilter ?? filter),
      matches: '',
      ...(!reuse && { groups: [], rows: [] }),
      error: '',
      more: false,
      loading: word ? 'search' : '',
    })
    wx.pageScrollTo({ scrollTop: 0, duration: 0 })
    return word ? fetchRows(false) : show()
  }
  function applyFilter(next: api.Filter) {
    const word = state.word.trim()
    // 清空输入后改回原条件，也要撤销暂存并恢复当前结果的计数。
    if (
      (!word || word === state.query) &&
      next.range === filter.range &&
      next.sort === filter.sort &&
      next.types.length === filter.types.length &&
      next.types.every((type) => filter.types.includes(type))
    ) {
      if (pendingFilter) {
        pendingFilter = undefined
        paint({ panel: false, pendingFilter: false, ...controls(filter) })
      } else if (state.panel) paint({ panel: false })
      return
    }
    if (!word) {
      pendingFilter = next
      paint({ panel: false, pendingFilter: true, ...controls(next) })
      return
    }
    if (next.range !== filter.range) counts = undefined
    filter = next
    return submit(word, 'filter')
  }
  async function show() {
    const id = ++serial
    retryPage = false
    if (!state.query && Date.now() < homeFreshUntil) return
    syncing = true
    if (state.query && !loaded.size) paint({ loading: 'search', error: '' })
    else if (state.error) paint({ error: '' })
    try {
      if (!state.query || !state.homeReady) {
        const config = api.config()
        const hot = !state.query && api.hot().catch(() => null)
        const cfg = await config
        if (id !== serial) return
        paint({
          name: cfg.site.siteName,
          slogan: cfg.site.slogan,
          drives: cfg.panTypes.filter((p) => p.enabled),
          homeReady: true,
        })
        if (hot) {
          const keywords = await hot
          if (id !== serial) return
          homeFreshUntil = Date.now() + 60_000
          paint({ hot: keywords?.items.length ? keywords.items : cfg.site.hotKeywords })
        }
      }
      if (!state.query) return
      if (loaded.size && scope === api.identity() && api.active()) {
        // 只有直接复用结果时才需单独核对登录。重搜和换号恢复由搜索接口核对会话。
        await api.verifySession()
        if (id !== serial) return
      }
      if (!loaded.size) {
        syncing = false
        return fetchRows(false)
      }
      // 游客与登录用户的游标签名不同。换号后重取已展示的页数，整体替换，避免清空列表把第 25 项滚回顶部。
      if (scope !== api.identity()) {
        snapshot = undefined
        const rows: Row[] = []
        let latest: api.SearchPage
        const restored = new Map<string, number>()
        const pages = new Set<string>()
        let next = ''
        do {
          const page = await pageAt(next)
          if (id !== serial) return
          latest = page
          for (const item of page.items) {
            const index = restored.get(item.id) ?? rows.length
            restored.set(item.id, index)
            rows[index] = rowFor(item)
          }
          pages.add(next)
          next = advance(pages, page.nextCursor)
        } while (next && pages.size < loaded.size)
        loaded = pages
        cursor = next
        scope = api.identity()
        positions = restored
        paint({ rows, running: !!latest!.running, more: !!cursor, ...summary(latest!, rows) })
      }
    } catch (error) {
      if (id === serial && (state.query || !state.homeReady))
        paint({ loading: '', error: message(error) })
    } finally {
      if (id === serial) {
        syncing = false
        schedule(0)
      }
    }
  }
  return {
    show,
    submit,
    hide() {
      invalidate()
      syncing = false
      if (state.panel) paint({ panel: false })
      if (state.loading === 'more') paint({ loading: '' })
    },
    input(word: string) {
      paint({ word })
    },
    selectDrive(code: string) {
      return applyFilter({ ...(pendingFilter ?? filter), types: code ? [code] : [] })
    },
    openChoice(key: string) {
      if (state.query && !state.panel && (key === 'range' || key === 'sort')) paint({ panel: key })
    },
    pick(value: string) {
      const key = state.panel
      if (!key || key === 'filters' || !choices[key].some((option) => option.value === value)) return
      return applyFilter({ ...(pendingFilter ?? filter), [key]: value })
    },
    next() {
      if (state.more && !syncing && !state.loading && !state.error && !state.panel)
        return scope === api.identity() ? fetchRows(true) : show()
    },
    retry() {
      if (syncing || state.loading) return
      // 会话复核失败时只重试复核，不能因为列表还有游标就误加载下一页。
      return retryPage && scope === api.identity() ? fetchRows(true) : show()
    },
    open() {
      if (state.panel) return
      draft(pendingFilter ?? filter)
      paint({ panel: 'filters' })
    },
    close() {
      paint({ panel: false })
    },
    reset() {
      draft(defaults())
    },
    choose(key: 'types' | 'range' | 'sort', value: string) {
      const { types } = state.draft
      if (key !== 'types') draft({ ...state.draft, [key]: value })
      else
        draft({
          ...state.draft,
          types: !value
            ? []
            : types.includes(value)
              ? types.filter((t) => t !== value)
              : [...types, value],
        })
    },
    apply() {
      return applyFilter(state.draft)
    },
  }
}

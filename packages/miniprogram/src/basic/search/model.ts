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
type Row = Omit<ReturnType<typeof present>, 'title'> & { parts: string[] }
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
  panel: false as false | 'filters' | keyof typeof choices,
  filtered: false,
  draft: defaults(),
  checked: {} as Record<string, boolean>,
}
type MarkPatch = Record<`rows[${number}].isUnlocked`, boolean>
type Patch = Partial<typeof initial> & Partial<Record<`rows[${number}]`, Row>> & MarkPatch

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
  let unsubscribe: (() => void) | undefined
  function invalidate() {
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
    const { title, ...row } = present(item, state.drives)
    return { ...row, parts: title.split(pattern) }
  }
  // 只在首屏构建分组。索引指向同一份行数据，续页、登录态变化仍只传变更的行。
  function summary(page: api.SearchPage, rows: Row[]) {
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
      groups: [...groups.values()],
      ...shortcuts(state.drives, filter.types, counts),
      matches: page.total ?? ('' as const),
    }
  }
  // 同一页只保留最后一次查询，分页重试沿用该页游标。返回时不重置原生滚动位置。
  async function fetchRows(append: boolean) {
    const id = ++serial
    retryPage = false
    if (append) paint({ loading: 'more', error: '' })
    try {
      const result = await pageAt(cursor)
      if (id !== serial) return
      const patch: Patch = {}
      const rows = append ? state.rows : []
      for (const item of result.items) {
        api.remember(item.id, item.isUnlocked)
        const index = positions.get(item.id) ?? rows.length
        positions.set(item.id, index)
        const row = rowFor(item)
        rows[index] = row
        if (append) patch[`rows[${index}]`] = row
      }
      scope = api.identity()
      loaded.add(cursor)
      cursor = advance(loaded, result.nextCursor)
      // 筛选成功后一次性替换展示中的旧列表，续页只发送新增或更新的行。
      const changes = {
        ...(!append && { rows, ...summary(result, rows) }),
        loading: '' as const,
        more: !!cursor,
      }
      state = { ...state, ...changes }
      render({ ...patch, ...changes })
    } catch (error) {
      if (id !== serial) return
      if ((append || snapshot) && error instanceof api.ApiError && error.code === 'CURSOR_INVALID')
        return submit(state.query, 'recover')
      retryPage = append
      paint({ loading: '', error: message(error), ...(!append && { groups: [], rows: [] }) })
      updateMarks()
    }
  }
  // 只跨线程同步布尔值，避免重复传输标题分段等整行数据。
  function updateMarks(hidden = false) {
    const patch: MarkPatch = {}
    state.rows.forEach((row, index) => {
      const isUnlocked = !hidden && api.granted(row.id)
      if (row.isUnlocked === isUnlocked) return
      row.isUnlocked = isUnlocked
      patch[`rows[${index}].isUnlocked`] = isUnlocked
    })
    if (Object.keys(patch).length) render(patch)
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
    if (!word || (mode === 'search' && !sameQuery)) filter = defaults()
    const filtered = !!filter.types.length || filter.range !== 'all' || filter.sort !== 'latest'
    paint({
      // 游标失效时只重取当前结果，不覆盖用户刚输入的新词或关闭筛选面板。
      ...(mode !== 'recover' && { word, panel: false }),
      query: word,
      filtered,
      ...shortcuts(state.drives, filter.types, counts),
      matches: '',
      rangeIndex: choices.range.findIndex((entry) => entry.value === filter.range),
      sortIndex: choices.sort.findIndex((entry) => entry.value === filter.sort),
      ...(!reuse && { groups: [], rows: [] }),
      error: '',
      more: false,
      loading: word ? 'search' : '',
    })
    wx.pageScrollTo({ scrollTop: 0, duration: 0 })
    return word ? fetchRows(false) : show()
  }
  function applyFilter(next: api.Filter) {
    const word = state.word.trim() || state.query
    if (!word) return
    if (
      word === state.query &&
      next.range === filter.range &&
      next.sort === filter.sort &&
      next.types.length === filter.types.length &&
      next.types.every((type) => filter.types.includes(type))
    ) {
      if (state.panel) paint({ panel: false })
      return
    }
    if (next.range !== filter.range) counts = undefined
    filter = next
    return submit(word, 'filter')
  }
  async function show() {
    // 其他页面的旧请求也可能使当前会话失效，先清理已展示的个人标记。
    unsubscribe ??= api.onSessionChange(() => updateMarks(true))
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
        let first: api.SearchPage
        const restored = new Map<string, number>()
        const pages = new Set<string>()
        let next = ''
        do {
          const page = await pageAt(next)
          if (id !== serial) return
          if (!next) first = page
          for (const item of page.items) {
            api.remember(item.id, item.isUnlocked)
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
        paint({ rows, more: !!cursor, ...summary(first!, rows) })
      } else updateMarks()
    } catch (error) {
      if (id === serial && (state.query || !state.homeReady))
        paint({ loading: '', error: message(error) })
    } finally {
      if (id === serial) syncing = false
    }
  }
  return {
    show,
    submit,
    hide() {
      unsubscribe?.()
      unsubscribe = undefined
      invalidate()
      syncing = false
      if (state.panel) paint({ panel: false })
      if (state.loading === 'more') paint({ loading: '' })
      updateMarks(true)
    },
    input(word: string) {
      paint({ word })
    },
    selectDrive(code: string) {
      return applyFilter({ ...filter, types: code ? [code] : [] })
    },
    openChoice(key: string) {
      if (state.query && !state.panel && (key === 'range' || key === 'sort')) paint({ panel: key })
    },
    pick(value: string) {
      const key = state.panel
      if (!key || key === 'filters' || !choices[key].some((option) => option.value === value)) return
      if (filter[key] === value) return paint({ panel: false })
      return applyFilter({ ...filter, [key]: value })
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
      draft(filter)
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

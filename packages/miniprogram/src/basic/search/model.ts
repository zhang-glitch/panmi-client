import type { Config } from '@panmi/shared'
import * as api from '../api'
import { message, present, type Render } from '../state'
const defaults = (): api.Filter => ({ types: [], range: 'all', sort: 'latest' })
export const initial = {
  name: '盘觅',
  slogan: '',
  hot: [] as string[],
  drives: [] as Config['panTypes'],
  word: '',
  query: '',
  rows: [] as ReturnType<typeof present>[],
  loading: '' as '' | 'search' | 'more',
  homeReady: false,
  error: '',
  more: false,
  partial: false,
  panel: false,
  filtered: false,
  draft: defaults(),
  checked: {} as Record<string, boolean>,
}
type Row = ReturnType<typeof present>
type Patch = Partial<typeof initial> & Partial<Record<`rows[${number}]`, Row>>

function advance(pages: Set<string>, next?: string) {
  return next && !pages.has(next) ? next : ''
}

export function searchModel(render: Render<Patch>) {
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
      return await api.search(state.query, filter, next, task)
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
  // 同一页只保留最后一次查询，分页重试沿用该页游标。返回时不重置原生滚动位置。
  async function fetchRows(append: boolean) {
    const id = ++serial
    retryPage = false
    if (append) paint({ loading: 'more', error: '' })
    try {
      const result = await pageAt(cursor)
      if (id !== serial) return
      const patch: Patch = {}
      for (const item of result.items) {
        api.remember(item.id, item.isUnlocked)
        const index = positions.get(item.id) ?? state.rows.length
        positions.set(item.id, index)
        const row = present(item, state.drives)
        state.rows[index] = row
        patch[`rows[${index}]`] = row
      }
      scope = api.identity()
      loaded.add(cursor)
      cursor = advance(loaded, result.nextCursor)
      // 仅跨线程发送本页新增或更新的行。首次查询已由 submit 清空旧数据。
      const changes = {
        loading: '' as const,
        more: !!cursor,
        partial: state.partial || !!result.partial,
      }
      state = { ...state, ...changes }
      render({ ...patch, ...changes })
    } catch (error) {
      if (id !== serial) return
      if (append && error instanceof api.ApiError && error.code === 'CURSOR_INVALID')
        return submit(state.query)
      retryPage = append
      paint({ loading: '', error: message(error) })
      updateMarks()
    }
  }
  // 返回时仅同步变化的授权标记，避免切一次标签就把整个长列表发给视图层。
  function updateMarks(hidden = false) {
    const patch: Patch = {}
    state.rows.forEach((row, index) => {
      const isUnlocked = !hidden && api.granted(row.id)
      if (row.isUnlocked === isUnlocked) return
      state.rows[index] = { ...row, isUnlocked }
      patch[`rows[${index}]`] = state.rows[index]
    })
    if (Object.keys(patch).length) render(patch)
  }
  function submit(value: string): Promise<void> {
    const word = value.trim()
    cursor = ''
    positions.clear()
    loaded.clear()
    syncing = false
    invalidate()
    if (!word || word !== state.query) filter = defaults()
    const filtered = !!filter.types.length || filter.range !== 'all' || filter.sort !== 'latest'
    paint({
      word,
      query: word,
      panel: false,
      filtered,
      rows: [],
      error: '',
      more: false,
      partial: false,
      loading: word ? 'search' : '',
    })
    wx.pageScrollTo({ scrollTop: 0, duration: 0 })
    return word ? fetchRows(false) : show()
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
        const rows: Row[] = []
        const restored = new Map<string, number>()
        const pages = new Set<string>()
        let partial = false
        let next = ''
        do {
          const page = await pageAt(next)
          if (id !== serial) return
          for (const item of page.items) {
            api.remember(item.id, item.isUnlocked)
            const index = restored.get(item.id) ?? rows.length
            restored.set(item.id, index)
            rows[index] = present(item, state.drives)
          }
          partial ||= !!page.partial
          pages.add(next)
          next = advance(pages, page.nextCursor)
        } while (next && pages.size < loaded.size)
        loaded = pages
        cursor = next
        scope = api.identity()
        positions = restored
        paint({ rows, more: !!cursor, partial })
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
      draft(filter)
      paint({ panel: true })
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
      const { range, sort, types } = state.draft
      if (
        range === filter.range &&
        sort === filter.sort &&
        types.length === filter.types.length &&
        types.every((type) => filter.types.includes(type))
      )
        return paint({ panel: false })
      filter = state.draft
      return submit(state.query)
    },
  }
}

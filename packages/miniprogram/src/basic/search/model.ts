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
  busy: false,
  error: '',
  more: false,
  partial: false,
  panel: false,
  filtered: false,
  draft: defaults(),
  checked: {} as Record<string, boolean>,
}
export function searchModel(render: Render<Partial<typeof initial>>) {
  let state = { ...initial },
    filter = defaults(),
    cursor = '',
    serial = 0,
    scope = api.identity()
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
    paint({ busy: true, error: '' })
    try {
      const result = await api.search(state.query, filter, cursor)
      if (id !== serial) return
      const rows = append ? state.rows.slice() : []
      for (const item of result.items) {
        api.remember(item.id, item.isUnlocked)
        if (!rows.some((row) => row.id === item.id)) rows.push(present(item, state.drives))
      }
      scope = api.identity()
      cursor = result.nextCursor || ''
      paint({ rows, busy: false, more: !!cursor, partial: !!result.partial })
    } catch (error) {
      if (id !== serial) return
      if (append && error instanceof api.ApiError && error.code === 'CURSOR_INVALID')
        return submit(state.query)
      paint({ busy: false, error: message(error), rows: marks() })
    }
  }
  function marks() {
    return state.rows.map((row) => ({ ...row, isUnlocked: api.granted(row.id) }))
  }
  function submit(value: string): Promise<void> {
    const word = value.trim()
    cursor = ''
    ++serial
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
      busy: false,
    })
    wx.pageScrollTo({ scrollTop: 0, duration: 0 })
    return word ? fetchRows(false) : show()
  }
  async function show() {
    const id = ++serial
    paint({ busy: true, error: '' })
    try {
      if (api.active()) await api.me()
      if (id !== serial) return
      if (!state.query || !state.drives.length) {
        const [cfg, hot] = await Promise.all([api.config(), api.hot()])
        if (id !== serial) return
        paint({
          name: cfg.site.siteName,
          slogan: cfg.site.slogan,
          drives: cfg.panTypes.filter((p) => p.enabled),
          hot: hot.items,
        })
      }
      // 游客与登录用户的游标签名不同。换号后重取已展示的页数，整体替换，避免清空列表把第 25 项滚回顶部。
      if (state.query && state.rows.length && scope !== api.identity()) {
        const rows: typeof state.rows = []
        let next = ''
        do {
          const page = await api.search(state.query, filter, next)
          if (id !== serial) return
          for (const item of page.items) {
            api.remember(item.id, item.isUnlocked)
            rows.push(present(item, state.drives))
          }
          next = page.nextCursor || ''
        } while (next && rows.length < state.rows.length)
        cursor = next
        scope = api.identity()
        paint({ rows, more: !!cursor })
      }
      paint({ busy: false, rows: marks() })
      if (state.query && !state.rows.length) await fetchRows(false)
    } catch (error) {
      if (id === serial) paint({ busy: false, error: message(error) })
    }
  }
  return {
    show,
    submit,
    hide() {
      ++serial
      paint({ panel: false, rows: state.rows.map((row) => ({ ...row, isUnlocked: false })) })
    },
    input(word: string) {
      paint({ word })
    },
    next() {
      if (state.more && !state.busy && !state.error) return fetchRows(true)
    },
    retry() {
      return state.more && scope === api.identity() ? fetchRows(true) : show()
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
      filter = state.draft
      return submit(state.query)
    },
  }
}

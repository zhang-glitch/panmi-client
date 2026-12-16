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
type Row = ReturnType<typeof present>
type Patch = Partial<typeof initial> & Partial<Record<`rows[${number}]`, Row>>

export function searchModel(render: Render<Patch>) {
  // 索引只对应当前列表，翻页去重不再为每条新结果遍历所有旧记录。
  let positions = new Map<string, number>()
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
      cursor = result.nextCursor || ''
      // 仅跨线程发送本页新增或更新的行。首次查询已由 submit 清空旧数据。
      const changes = { busy: false, more: !!cursor, partial: state.partial || !!result.partial }
      state = { ...state, ...changes }
      render({ ...patch, ...changes })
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
    positions.clear()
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
        const rows: Row[] = []
        const restored = new Map<string, number>()
        let partial = false
        let next = ''
        do {
          const page = await api.search(state.query, filter, next)
          if (id !== serial) return
          for (const item of page.items) {
            api.remember(item.id, item.isUnlocked)
            const index = restored.get(item.id) ?? rows.length
            restored.set(item.id, index)
            rows[index] = present(item, state.drives)
          }
          partial ||= !!page.partial
          next = page.nextCursor || ''
        } while (next && rows.length < state.rows.length)
        cursor = next
        scope = api.identity()
        positions = restored
        paint({ rows, more: !!cursor, partial, busy: false })
      } else paint({ busy: false, rows: marks() })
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

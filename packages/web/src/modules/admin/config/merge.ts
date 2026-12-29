import type { ConfigData, Section, Sections } from '@/api/admin/config'
import { pick } from './fields'

export type Choice = 'mine' | 'latest'
export type Choices = Record<string, Choice>
export type Difference = {
  id: string
  label: string
  kind?: Kind
  context?: string
  unit: string
  original: string
  latest: string
  mine: string
}

const labels: Record<string, string> = {
  signin: '每日签到奖励',
  toolApproved: '工具采纳奖励',
  detailUnlockCost: '查看详情消耗',
  channels: '搜索频道',
  plugins: '搜索插件',
  panTypes: '网盘类型',
  windowMs: '搜索窗口（毫秒）',
  cacheTTL: '重复搜索缓存（秒）',
  keywordBlacklist: '关键词黑名单',
  keywordWhitelist: '关键词白名单',
  githubBoards: 'GitHub 榜单',
  libraryIntro: '工具库介绍',
  categories: '工具分类',
  suggestedTags: '推荐标签',
  dailySubmitLimit: '每日投稿上限',
  urlBlacklist: '网址黑名单',
  siteName: '站点名称',
  slogan: '站点标语',
  defaultTheme: '默认主题',
  disclaimer: '免责声明',
  firstVisitTip: '首次访问提示',
  insufficientPointsText: '积分不足提示',
  hotKeywords: '热门关键词',
  feedbackTarget: '意见反馈',
  author: '作者主页',
  authorEntryEnabled: '首页作者入口',
  qrCodes: '二维码',
}

// 配置由 JSON 数据组成。忽略对象属性的插入顺序，但保留数组顺序。
export function equal(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false
  if (Array.isArray(left) && Array.isArray(right))
    return left.length === right.length && left.every((item, i) => equal(item, right[i]))
  const a = left as Record<string, unknown>,
    b = right as Record<string, unknown>
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && equal(a[key], b[key]))
  )
}

const listFields = new Set(['categories', 'panTypes', 'githubBoards', 'qrCodes', 'plugins', 'channels'])
const fields: Record<string, string> = {
  name: '名称',
  label: '名称',
  enabled: '状态',
  template: '模板',
  url: '链接',
  source: '来源',
  description: '说明',
  imageKey: '图片',
  options: '参数',
  page: '页码',
  per_page: '每页数量',
  order_by: '排序依据',
  order: '方向',
}
type Entry = Record<string, unknown>
type Kind = '修改' | '新增' | '删除' | '排序'
type Choose = <T>(
  id: string,
  label: string,
  unit: string,
  original: T,
  mine: T,
  remote: T,
  kind?: Kind,
  context?: string,
  format?: (value: T) => string,
) => T

function describe(value: unknown): string {
  if (typeof value === 'boolean') return value ? '启用' : '停用'
  if (Array.isArray(value)) return value.join('、') || '空列表'
  if (value && typeof value === 'object')
    return (
      Object.entries(value)
        .map(([k, v]) => k + ' = ' + (k === 'links' ? describe(v) : v))
        .join(' · ') || '默认'
    )
  return String(value ?? '') || '未填写'
}

function byIdentity(list: Entry[], base?: Map<string, Entry>) {
  return new Map(
    list.map(({ order, ...item }, index) => {
      const id = String(item.id ?? item.code)
      // 已有记录的相对排序单独比较。双方新增同一记录时，位置也是选择的一部分。
      if (order !== undefined && base && !base.has(id)) item.order = index + 1
      return [id, item] as const
    }),
  )
}
function title(row: Entry) {
  return String(row.label ?? row.name)
}

// 先比较共有记录的相对顺序。单边新增、删除不应使后面所有记录都产生排序冲突。
// 非共有记录按各自版本中的前一项定位，落在同一位置时先排已发布的记录。
function arrange(
  base: string[],
  local: string[],
  latest: string[],
  kept: Set<string>,
  choose: Choose,
  key: string,
  name: (id: string) => string,
) {
  const mineSet = new Set(local),
    remoteSet = new Set(latest)
  const shared = new Set(base.filter((id) => mineSet.has(id) && remoteSet.has(id)))
  const common = (ids: string[]) => ids.filter((id) => shared.has(id))
  const original = [...shared],
    left = common(local),
    right = common(latest)
  const format = (order: string[]) =>
    order
      .flatMap((id, index) =>
        left[index] === right[index] && original[index] === left[index]
          ? []
          : [index + 1 + ' · ' + name(id)],
      )
      .join('\n')
  const order = choose(
    key + ':order',
    labels[key] + '顺序',
    '',
    original,
    left,
    right,
    '排序',
    '',
    format,
  )
  const buckets = new Map<string, string[]>([
    ['', []],
    ...order.map((id) => [id, []] as [string, string[]]),
  ])
  for (const ids of [latest, local]) {
    let anchor = ''
    for (const id of ids) {
      if (shared.has(id)) anchor = id
      else if (kept.delete(id)) buckets.get(anchor)!.push(id)
    }
  }
  return [...buckets.get('')!, ...order.flatMap((id) => [id, ...buckets.get(id)!])]
}

function mergeList(key: string, before: Entry[], draft: Entry[], current: Entry[], choose: Choose) {
  // 自定义频道忽略大小写，保存时仍须使用已发布的标识和名称。
  if (key === 'channels') {
    const published = new Map(current.map((row) => [String(row.id).toLowerCase(), row]))
    const canonical = (row: Entry) => {
      const saved = published.get(String(row.id).toLowerCase())
      return saved && saved.id !== row.id ? { ...row, id: saved.id, name: saved.name } : row
    }
    before = before.map(canonical)
    draft = draft.map(canonical)
  }
  const base = byIdentity(before),
    local = byIdentity(draft, base),
    latest = byIdentity(current, base)
  const result = new Map<string, Entry>()
  const ids = new Set([...base.keys(), ...local.keys(), ...latest.keys()])
  const names = new Map<string, string>()
  const counts = new Map<string, number>()
  for (const id of ids) {
    const name = title((base.get(id) ?? latest.get(id) ?? local.get(id))!)
    names.set(id, name)
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  function display(id: string) {
    const name = names.get(id)!
    return counts.get(name)! > 1 ? name + '（' + id + '）' : name
  }
  const positions = new Map<string, number>()
  for (const id of ids) {
    const a = base.get(id),
      b = local.get(id),
      c = latest.get(id)
    const prefix = key + ':' + encodeURIComponent(id)
    const heading = labels[key] + ' · ' + display(id)
    if (!a || !b || !c) {
      // 同标识新增、删除与修改交叉时，仅对这一条记录作选择。
      const edited = (b ?? c)!
      const format = (item: Entry | undefined) => {
        if (!item) return a ? '删除此项' : '尚未添加'
        return [...new Set([...Object.keys(a ?? item), ...Object.keys(edited)])]
          .filter(
            (field) => field !== 'id' && field !== 'code' && (!a || !equal(a[field], edited[field])),
          )
          .map((field) => (field === 'order' ? '位置' : fields[field]) + ' · ' + describe(item[field]))
          .join('\n')
      }
      const selected = choose(prefix, heading, '', a, b, c, a ? '删除' : '新增', id, format)
      // 同标识新增的冲突项有明确序号，不能被同一位置的其他新增项挤走。
      if (!a && b && c && selected?.order !== undefined && !equal(b, c))
        positions.set(id, Number(selected.order) - 1)
      if (selected) result.set(id, selected)
      continue
    }
    const merged: Entry = {}
    for (const field of new Set([...Object.keys(a), ...Object.keys(b), ...Object.keys(c)])) {
      // 仅拆分公开的搜索参数。私密参数继续沿用服务端的掩码语义。
      if (key === 'plugins' && id === 'cyg' && field === 'options') {
        const [old, mine, remote] = [a, b, c].map((item) => (item.options ?? {}) as Entry)
        const options: Entry = {}
        for (const option of new Set([
          ...Object.keys(old),
          ...Object.keys(mine),
          ...Object.keys(remote),
        ])) {
          const value = choose(
            prefix + ':options:' + option,
            heading + ' · ' + (fields[option] ?? option),
            '',
            old[option],
            mine[option],
            remote[option],
            '修改',
            id,
          )
          if (value !== undefined) options[option] = value
        }
        if (Object.keys(options).length || (b.options && c.options)) merged.options = options
        continue
      }
      const value = choose(
        prefix + ':' + field,
        heading + ' · ' + fields[field],
        '',
        a[field],
        b[field],
        c[field],
        '修改',
        id,
      )
      if (value !== undefined) merged[field] = value
    }
    result.set(id, merged)
  }
  let order = arrange(
    [...base.keys()],
    [...local.keys()],
    [...latest.keys()],
    new Set(result.keys()),
    choose,
    key,
    display,
  )
  if (key === 'channels' || key === 'plugins') return order.map((id) => result.get(id)!)
  if (positions.size) {
    // 多项选择同一序号时按现有合并顺序相邻插入，超出新列表长度时顺延至末尾。
    const fixed = order
      .filter((id) => positions.has(id))
      .sort((a, b) => positions.get(a)! - positions.get(b)!)
    const rest = order.filter((id) => !positions.has(id))
    let next = 0
    for (const id of fixed) {
      const index = Math.min(rest.length, Math.max(next, positions.get(id)!))
      rest.splice(index, 0, id)
      next = index + 1
    }
    order = rest
  }
  const unchanged = equal(order, [...latest.keys()])
  return order.map((id, index) => ({
    ...result.get(id),
    order: unchanged ? current[index].order : index + 1,
  }))
}

// 文字列表以词条自身为标识。整组清空与对方新增同时发生时，明确确认清空意图。
function mergeWords(key: string, base: string[], mine: string[], latest: string[], choose: Choose) {
  if (base.length && (!mine.length || !latest.length))
    return choose(key, labels[key], '', base, mine, latest, '删除')
  const a = new Set(base),
    b = new Set(mine),
    c = new Set(latest)
  const kept = new Set(
    [...mine, ...latest].filter((word) => !a.has(word) || (b.has(word) && c.has(word))),
  )
  // 空白名单会取消搜索范围限制，双方分别删词时不能推断出清空意图。
  if (key === 'keywordWhitelist' && !kept.size)
    return choose(key, labels[key], '', base, mine, latest, '删除')
  return arrange(base, mine, latest, kept, choose, key, (id) => id)
}

// 以开始编辑时的版本为基线。只合并互不冲突的改动。
export function reconcile(
  page: Section,
  before: ConfigData,
  draft: object,
  latest: ConfigData,
  choices: Choices = {},
) {
  const rows: Difference[] = []
  function choose<T>(
    id: string,
    label: string,
    unit: string,
    original: T,
    mine: T,
    remote: T,
    kind?: Kind,
    context?: string,
    format: (value: T) => string = describe,
  ): T {
    if (equal(mine, original) || equal(mine, remote)) return remote
    if (equal(original, remote)) return mine
    rows.push({
      id,
      label,
      unit,
      kind,
      context,
      original: format(original),
      latest: format(remote),
      mine: format(mine),
    })
    return choices[id] === 'latest' ? remote : mine
  }

  if (page === 'limits') {
    const local = draft as Sections['limits']
    const merged = pick('limits', latest)
    const defaults = new Map([before.total!, ...before.routes!].map((row) => [row.id, row]))
    // overrides 为稀疏存储。恢复默认相当于改回该字段的默认值，不能删除同一行的其他改动。
    const active = [latest.total!, ...latest.routes!]
    const visible = new Set(active.map((row) => row.id))
    // 另一登录模式的接口没有可见默认值。恢复默认就是删除覆盖项，不能误删他人的新设置。
    for (const [id, old] of Object.entries(before.overrides!)) {
      if (visible.has(id) || local.overrides[id] || !latest.overrides![id]) continue
      const selected = choose(
        'hidden:' + id,
        '其他登录模式 · ' + id,
        '',
        old,
        undefined,
        latest.overrides![id],
        '删除',
        id,
        (limit) => (limit ? `游客 ${limit.guest} 次/分 · 普通用户 ${limit.user} 次/分` : '恢复默认'),
      )
      if (!selected) delete merged.overrides[id]
    }
    for (const row of active) {
      const id = row.id
      const original = defaults.get(id) ?? row
      const old = before.overrides![id] ?? original
      const mine = local.overrides[id] ?? original
      const remote = latest.overrides![id] ?? row
      const field = (key: 'guest' | 'user', subject: string) => {
        if (mine[key] === old[key]) return remote[key]
        const edited = mine[key] === original[key] ? row[key] : mine[key]
        return choose(id + ':' + key, row.name + ' · ' + subject, '次/分', old[key], edited, remote[key])
      }
      const guest = field('guest', '游客 IP')
      const user = field('user', '普通用户 ID')
      if (guest === row.guest && user === row.user) delete merged.overrides[id]
      else merged.overrides[id] = { guest, user }
    }
    merged.dynamicKeyFailuresPerIp = choose(
      'failures',
      '动态密钥输错上限',
      '次/分',
      before.dynamicKeyFailuresPerIp!,
      local.dynamicKeyFailuresPerIp,
      latest.dynamicKeyFailuresPerIp!,
    )
    return { merged, rows }
  }

  const original = pick(page, before)
  const merged = pick(page, latest)
  function values(obj: object) {
    return (
      page === 'rules' || page === 'search' ? (obj as Record<string, unknown>)[page] : obj
    ) as Record<string, unknown>
  }
  const old = values(original),
    mine = values(draft),
    remote = values(merged)
  for (const id of new Set([...Object.keys(old), ...Object.keys(mine), ...Object.keys(remote)])) {
    const a = old[id],
      b = mine[id],
      c = remote[id]
    if (equal(a, b) || equal(b, c)) continue
    if (equal(a, c)) remote[id] = b
    else if (listFields.has(id))
      remote[id] = mergeList(id, a as Entry[], b as Entry[], c as Entry[], choose)
    else if (Array.isArray(a)) remote[id] = mergeWords(id, a, b as string[], c as string[], choose)
    else remote[id] = choose(id, labels[id], page === 'rules' ? '积分' : '', a, b, c)
  }
  return { merged, rows }
}

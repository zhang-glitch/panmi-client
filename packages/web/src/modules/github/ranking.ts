import type { Mode, Ranking, Repository } from '@/api/github'
export const templates = {
  launch: '朝霞发射场',
  paper: '云端星图',
  cosmos: '月夜天文台',
  forest: '林间阅读',
  ocean: '海岸码头',
  amber: '枫叶咖啡馆',
  cloud: '晴空来信',
  host: '薄荷工坊',
  code: '紫藤夜色',
  office: '樱花手帐',
}
export type Template = keyof typeof templates
export function validTemplate(value: unknown): value is Template {
  return typeof value === 'string' && Object.hasOwn(templates, value)
}
export const modes = { trend: '趋势', new: '新秀', active: '活跃', total: '总 Star', fork: 'Fork 排行' }
export const periods: Record<string, string> = {
  today: '今日',
  yesterday: '昨日',
  thisWeek: '本周',
  lastWeek: '上周',
  thisMonth: '本月',
  lastMonth: '上个月',
  day1: '近 24 小时',
  day7: '近 7 天',
  day30: '近 30 天',
  day90: '近 90 天',
  month6: '近半年',
  year1: '近一年',
  all: '不限',
  weekly: '本周',
  daily: '今日',
  monthly: '本月',
}
export const languages: Record<string, string> = {
  all: '全部语言',
  python: 'Python',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  go: 'Go',
  rust: 'Rust',
  java: 'Java',
}
export const detail = (item: Repository) => item.usage || item.description || '暂无仓库简介'
export function count(item: Repository, mode: Mode) {
  const n = mode === 'trend' ? item.periodStars : mode === 'fork' ? item.forks : item.stars
  return n == null ? '—' : (mode === 'trend' ? '+' : '') + n.toLocaleString('en-US')
}
const day = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export function posterLabels(data: Ranking) {
  const { mode, period, start, end, fetchedAt, items } = data
  const when = period === 'all' ? '' : periods[period]
  const column = mode === 'trend' ? when + '新增 Star' : mode === 'fork' ? 'Fork 数' : '总 Star'
  const date =
    start && end ? day.formatRange(new Date(start), new Date(end)) : day.format(new Date(fetchedAt))
  const subtitle =
    when +
    modes[mode] +
    (data.language ? ' · ' + languages[data.language] : '') +
    ' · TOP ' +
    items.length
  return { column, date, subtitle }
}
export function rankingText(data: Ranking) {
  const { column, date, subtitle } = posterLabels(data)
  return [
    'GitHub ' + data.name,
    subtitle + ' · ' + date,
    ...data.items.map(
      (item, index) =>
        index +
        1 +
        '. ' +
        item.owner +
        '/' +
        item.name +
        '  ' +
        column +
        ' ' +
        count(item, data.mode) +
        (data.mode === 'trend' ? ' · 总 Star ' + item.stars : '') +
        '\n' +
        detail(item) +
        '\n' +
        item.url,
    ),
  ].join('\n')
}
// 校验来源而不二次拼装查询，避免损坏 C++ 和时区偏移。
export function publicLink(raw: string | null | undefined, kind: 'api' | 'search' | 'trend') {
  if (!raw || !URL.canParse(raw)) return
  const url = new URL(raw)
  if (url.username || url.password || url.hash || url.protocol !== 'https:') return
  if (kind === 'api')
    return url.host === 'api.github.com' && url.pathname === '/search/repositories' ? raw : undefined
  if (url.host !== 'github.com') return
  if (kind === 'search') return url.pathname === '/search' ? raw : undefined
  return /^\/trending(?:\/[a-z]+)?$/.test(url.pathname) ? raw : undefined
}

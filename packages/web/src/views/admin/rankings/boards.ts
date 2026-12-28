import { requestId } from '@/utils/requestId'
import type { Board } from '@/api/admin/config'
import { publicLink, type Template } from '@/modules/github/ranking'
// 预设与模板显式对应，模板选择器调整显示顺序不应改变预设。
const presets: [string, string, Template][] = [
  ['综合榜', 'stars:>0', 'paper'],
  ['AI 工具榜', 'topic:ai', 'cosmos'],
  ['Agent Skills 榜', 'topic:agent-skills', 'forest'],
  ['MCP 榜', 'topic:mcp', 'ocean'],
  ['开发工具榜', 'topic:developer-tools', 'amber'],
  ['网盘工具榜', 'topic:cloud-storage', 'cloud'],
  ['自部署榜', 'topic:self-hosted', 'host'],
  ['AI 编程榜', 'topic:ai-coding', 'code'],
  ['效率办公榜', 'topic:productivity', 'office'],
]
export const suggestions = presets.map(([name, q, template]) => ({
  name,
  url: 'https://github.com/search?type=repositories&q=' + encodeURIComponent(q),
  template,
}))
export function newBoard(boards: Board[]): Board {
  return {
    id: requestId(),
    name: '',
    enabled: true,
    order: boards.length + 1,
    source: 'search',
    template: 'paper',
    url: '',
  }
}
// 链接会公开给读者，仅接收 GitHub 仓库搜索，日期、排序与可见范围由服务端决定。
export function queryOf(link: string) {
  if (!publicLink(link, 'search') && !publicLink(link, 'api')) return
  const params = new URL(link).searchParams
  if (
    params.getAll('q').length !== 1 ||
    [...params.keys()].some(
      (k) => !['q', 'type', 's', 'o', 'sort', 'order', 'page', 'per_page'].includes(k),
    )
  )
    return
  const q = params.get('q')!.trim()
  if (
    (params.get('type') ?? 'repositories').toLowerCase() !== 'repositories' ||
    q.length > 160 ||
    /(?:^|\s)(?:-?(?:created|pushed|sort|is|fork|archived):|OR\b|NOT\b)/i.test(q)
  )
    return
  return q
}
export function nameProblem(board: Board, others: Board[]) {
  if (!board.name) return '请填写榜单名称'
  return others.some((x) => x.name === board.name) ? '榜单名称已存在' : ''
}
export function linkProblem(board: Board, others: Board[]) {
  if (board.source === 'trending') return ''
  const q = queryOf(board.url!)
  if (!q) return '请使用 GitHub 仓库搜索链接，时间和排序由系统设置'
  return others.some((x) => x.source !== 'trending' && queryOf(x.url!) === q)
    ? '请勿重复配置相同来源和查询'
    : ''
}

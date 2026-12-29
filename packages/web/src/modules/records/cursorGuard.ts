import { ApiError } from '@panmi/shared'

// 只扫描新返回的一页。保留最先出现的记录及顺序，不合并没有独立 ID 的兑换明细等。
export function pageItems<T>(saved: T[] = []) {
  const seen = new Set<string>()
  function unique(row: T) {
    if (!row || typeof row !== 'object' || !('id' in row) || typeof row.id !== 'string') return true
    if (seen.has(row.id)) return false
    seen.add(row.id)
    return true
  }
  saved.forEach(unique)
  return (items: T[], first: boolean, next?: string) => {
    if (first) seen.clear()
    const result = items.filter(unique)
    if (!next) seen.clear()
    return result
  }
}

// 只在响应成功、且仍属于当前查询时推进。失败可重试，重复游标沿用失效游标的恢复逻辑。
export function cursorGuard() {
  const visited = new Set<string>()
  return (current: string, next?: string) => {
    if (!current || !next) visited.clear()
    else {
      visited.add(current)
      if (visited.has(next)) throw new ApiError(400, '分页信息已失效，请重试', 'CURSOR_INVALID')
    }
    return next || ''
  }
}

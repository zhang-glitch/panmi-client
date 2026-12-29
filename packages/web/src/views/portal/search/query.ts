import type { LocationQuery } from 'vue-router'
import type { SearchQuery } from '@/api/search'

/** 仅接收单个网盘类型和支持的排序、时间范围。 */
export function parseSearchQuery(raw: LocationQuery): SearchQuery {
  const { keyword, range, sort, type } = raw
  return {
    keyword: typeof keyword === 'string' ? keyword.trim() : '',
    range: range === 'day' || range === 'week' || range === 'month' ? range : 'all',
    sort: sort === 'relevance' ? 'relevance' : 'latest',
    type: typeof type === 'string' && type ? [type] : [],
  }
}

// 每次换词只编译一次。保留实际命中的大小写，C++、.NET 等按字面量匹配。
export function titlePattern(keyword: string) {
  if (!keyword) return null
  const literal = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp('(' + literal + ')', 'iu')
}

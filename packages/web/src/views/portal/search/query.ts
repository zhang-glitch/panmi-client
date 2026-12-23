import type { LocationQuery } from 'vue-router'
import type { SearchQuery } from '@/api/search'

/** 路由可来自外部分享。仅接受支持的排序与时间范围，保留多选网盘的首次出现顺序。 */
export function parseSearchQuery(raw: LocationQuery): SearchQuery {
  const { keyword, range, sort, type } = raw
  return {
    keyword: typeof keyword === 'string' ? keyword.trim() : '',
    range: range === 'day' || range === 'week' || range === 'month' ? range : 'all',
    sort: sort === 'relevance' ? 'relevance' : 'latest',
    type: [...new Set([type].flat().filter((s): s is string => !!s))],
  }
}

// 每次换词只编译一次。保留实际命中的大小写，C++、.NET 等按字面量匹配。
export function titlePattern(keyword: string) {
  if (!keyword) return null
  const literal = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp('(' + literal + ')', 'iu')
}

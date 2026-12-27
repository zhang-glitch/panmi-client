import type { Page, Resource } from '@panmi/shared'
import { request } from './http'

export interface SearchQuery {
  keyword: string
  type: string[]
  range: 'all' | 'day' | 'week' | 'month'
  sort: 'latest' | 'relevance'
}
export const getHotKeywords = () => request<Page<string>>('/search/hot-keywords')
export const getSuggestions = (value: string, signal: AbortSignal) =>
  request<Page<string>>('/search/suggest?q=' + encodeURIComponent(value), { signal })

export interface SearchPage extends Page<Resource> {
  grouped?: boolean
  snapshot?: string
  total?: number
  typeCounts?: Record<string, number>
  supplement?: string
  updateCursor?: string
  added?: number
}
export function searchResources(
  query: SearchQuery,
  cursor: string,
  signal: AbortSignal,
  supplement = 'auto',
  snapshot?: string,
) {
  const { keyword, range, sort, type } = query
  const params = new URLSearchParams({ keyword, range, sort })
  if (!type.length) params.set('group', 'drive')
  type.forEach((code) => params.append('type', code))
  if (cursor) params.set('cursor', cursor)
  else if (snapshot) params.set('snapshot', snapshot)
  else params.set('supplement', supplement)
  return request<SearchPage>('/search?' + params, { signal })
}

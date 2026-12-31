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
  progressVersion?: string
  grouped?: boolean
  remainingMs: number
  snapshot?: string
  total?: number
  typeCounts?: Record<string, number>
  running?: boolean
  removed?: string[]
}
export function searchResources(
  query: SearchQuery,
  cursor: string,
  signal: AbortSignal,
  snapshot?: string,
  poll = false,
  progressVersion?: string,
) {
  return request<SearchPage>(searchPath(query, cursor, snapshot, poll, progressVersion), { signal })
}

export function progressURL(query: SearchQuery, snapshot: string) {
  return (import.meta.env.VITE_API_BASE || '/api') + searchPath(query, '', snapshot, true)
}

function searchPath(
  query: SearchQuery,
  cursor: string,
  snapshot?: string,
  poll = false,
  progressVersion?: string,
) {
  const { keyword, range, sort, type } = query
  const params = new URLSearchParams({ keyword, range, sort })
  if (!type.length) params.set('group', 'drive')
  type.forEach((code) => params.append('type', code))
  if (cursor) params.set('cursor', cursor)
  else if (snapshot) params.set('snapshot', snapshot)
  if (poll) params.set('poll', '1')
  if (progressVersion) params.set('progressVersion', progressVersion)
  return '/search?' + params
}

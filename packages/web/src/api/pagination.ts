import type { Page } from '@panmi/shared'
import { request } from '@/api/http'

/** 私人列表按游标取页。未提供筛选或游标时省略参数。 */
export function pagedRequest<T>(path: string) {
  return (cursor: string, signal: AbortSignal, keyword = '') => {
    const params = new URLSearchParams()
    if (keyword) params.set('keyword', keyword)
    if (cursor) params.set('cursor', cursor)
    return request<Page<T>>(path + (params.size ? '?' + params : ''), { signal })
  }
}

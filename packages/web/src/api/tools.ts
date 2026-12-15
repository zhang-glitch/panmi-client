import type { Page } from '@panmi/shared'
import { request } from './http'

export interface Tool {
  name: string
  url: string
  description: string
}
export function getTools(keyword: string, category: string, cursor: string, signal: AbortSignal) {
  const params = new URLSearchParams()
  if (keyword) params.set('keyword', keyword)
  if (category) params.set('category', category)
  if (cursor) params.set('cursor', cursor)
  return request<Page<Tool>>('/tools?' + params, { signal })
}

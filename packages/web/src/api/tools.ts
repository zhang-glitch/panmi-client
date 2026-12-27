import { pagedRequest } from './pagination'
import type { Page } from '@panmi/shared'
import { request } from './http'

export interface ToolInput {
  category: string
  tags: string[]
  name: string
  url: string
  description: string
}
export interface Tool extends ToolInput {
  id: string
  submittedBy?: string
  listedAt?: string
  publishedAt?: string
  iconUrl?: string
  submitterName: string
  isFavorite: boolean
}
export interface CategoryCount {
  category: string
  total: number
}

export function setFavorite(id: string, favorite: boolean) {
  return request('/tools/' + encodeURIComponent(id) + '/favorite', {
    method: favorite ? 'PUT' : 'DELETE',
  })
}

export function getTools(
  keyword: string,
  category: string,
  tags: string[],
  cursor: string,
  signal: AbortSignal,
  sort = 'latest',
  preview?: number,
) {
  const params = new URLSearchParams()
  if (keyword) params.set('keyword', keyword)
  if (category) params.set('category', category)
  for (const tag of tags) params.append('tag', tag)
  if (sort !== 'latest') params.set('sort', sort)
  if (cursor) params.set('cursor', cursor)
  if (preview) params.set('preview', String(preview))
  return request<Page<Tool> & { total?: number; groups?: CategoryCount[] }>('/tools?' + params, {
    signal,
  })
}

export interface Submission {
  id: string
  revision: number
  status: 'pending' | 'approved' | 'rejected'
  visible: boolean
  candidate?: ToolInput
  approved?: ToolInput
  reason?: string
  hiddenReason?: string
  createdAt: string
}

export const getFavorites = pagedRequest<Tool>('/tools/favorites')
export const getSubmissions = pagedRequest<Submission>('/tools/mine')
export const getOwnSubmission = (id: string, signal: AbortSignal) =>
  request<Page<Submission>>('/tools/mine?id=' + encodeURIComponent(id), { signal })
export const createSubmission = (body: ToolInput, key: string) =>
  request<Submission>('/tools', { method: 'POST', body, headers: { 'Idempotency-Key': key } })
export const editSubmission = (entry: Submission, body: ToolInput) =>
  request<Submission>('/tools/' + encodeURIComponent(entry.id), {
    method: 'PUT',
    body: { ...body, revision: entry.revision },
  })
export const deleteSubmission = (entry: Submission) =>
  request('/tools/' + encodeURIComponent(entry.id), {
    method: 'DELETE',
    headers: { 'If-Match': '"' + entry.revision + '"' },
  })

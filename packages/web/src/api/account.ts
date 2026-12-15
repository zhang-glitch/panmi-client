import type { Page } from '@panmi/shared'
import { request } from './http'
import type { Tool } from './tools'

// 不可用资源仅保留标题快照，防止视图误读已下架记录的网盘信息。
export type Unlocked = {
  id: string
  title: string
  unlockedAt: string
} & ({ available: false } | { available: true; type: string; source: string })

export interface Transaction {
  id: string
  kind: 'signin' | 'tool' | 'redeem' | 'unlock' | 'adjust'
  delta: number
  balance: number
  createdAt: string
  note?: string
}

export interface ToolInput extends Tool {
  category: string
  tags: string[]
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

/** 私人列表按游标取页。未提供筛选或游标时省略参数。 */
function page<T>(path: string) {
  return (cursor: string, signal: AbortSignal, keyword = '') => {
    const params = new URLSearchParams()
    if (keyword) params.set('keyword', keyword)
    if (cursor) params.set('cursor', cursor)
    return request<Page<T>>(path + (params.size ? '?' + params : ''), { signal })
  }
}
export const getUnlocked = page<Unlocked>('/resources/unlocked')
export const getTransactions = page<Transaction>('/points/transactions')
export const getFavorites = page<Tool & { id: string }>('/tools/favorites')
export const getSubmissions = page<Submission>('/tools/mine')
export const unfavorite = (id: string) =>
  request('/tools/' + encodeURIComponent(id) + '/favorite', { method: 'DELETE' })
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

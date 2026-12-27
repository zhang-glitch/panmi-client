import type { Page } from '@panmi/shared'
import type { Submission } from '../tools'
import { request } from '../http'

export interface ReviewItem extends Submission {
  submittedBy: string
  submitterName: string
}
export interface ToolFilters {
  id?: string
  status: Submission['status'] | ''
  visible: 'true' | 'false' | 'hidden' | ''
  keyword: string
}
export function adminTools(filters: ToolFilters, cursor: string, signal: AbortSignal) {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries({ ...filters, cursor })) if (value) params.set(name, value)
  return request<Page<ReviewItem> & { pendingCount?: number }>(
    '/admin/tools' + (params.size ? '?' + params : ''),
    { signal },
  )
}
const path = (id: string) => '/admin/tools/' + encodeURIComponent(id)
// 审核候选与切换线上可见性是两个独立动作。都以打开确认窗口时的版本为准。
export function review({ id, revision }: ReviewItem, decision: 'approve' | 'reject', reason: string) {
  return request<ReviewItem>(path(id) + '/review', {
    method: 'PUT',
    body: { revision, decision, reason: decision === 'reject' ? reason : undefined },
  })
}
export function visibility({ id, revision }: ReviewItem, visible: boolean, reason: string) {
  return request<ReviewItem>(path(id) + '/visibility', {
    method: 'PUT',
    body: { revision, visible, reason: visible ? undefined : reason },
  })
}

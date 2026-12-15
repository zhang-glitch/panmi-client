import type { Page, ReportReason, ResourceLink } from '@panmi/shared'
import { request } from '../http'
export interface Report {
  id: string
  resourceId: string
  title: string
  reporterId: string
  reporterName: string
  reason: ReportReason
  description?: string
  status: 'pending' | 'resolved' | 'ignored'
  result?: string
  createdAt: string
}
export type Resolution = 'hide' | 'delete' | 'ignore'
type Inspection = { report: Report } & ({ available: false } | ({ available: true } & ResourceLink))
const root = '/admin/reports'
export function reports(status: Report['status'] | '', cursor: string, signal: AbortSignal) {
  const params = new URLSearchParams()
  if (status) params.set('reportStatus', status)
  if (cursor) params.set('cursor', cursor)
  return request<Page<Report>>(root + (params.size ? '?' + params : ''), { signal })
}
const path = (id: string) => root + '/' + encodeURIComponent(id)
// 核验有独立的权限和审计，只在操作员主动请求时读取单条链接。
export const inspectReport = (id: string, signal: AbortSignal) =>
  request<Inspection>(path(id), { signal })
export const resolveReport = (id: string, action: Resolution, reason: string) =>
  request<Report>(path(id) + '/resolve', { method: 'PUT', body: { action, reason } })

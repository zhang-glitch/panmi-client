import type { ResourceSummary, ResourceLink, ReportReason } from '@panmi/shared'
import { request } from './http'

const path = (id: string) => '/resource/' + encodeURIComponent(id)
export const getSummary = (id: string, signal: AbortSignal) =>
  request<ResourceSummary>(path(id), { signal })
export const getDetail = (id: string, signal: AbortSignal) =>
  request<ResourceLink>(path(id) + '/detail', { signal })
export const unlockResource = (id: string, expectedCost: number, key: string) =>
  request<ResourceLink>(path(id) + '/unlock', {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: { expectedCost },
  })
export const reportResource = (id: string, reason: ReportReason, description: string, key: string) =>
  request(path(id) + '/report', {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: { reason, description: reason === 'other' ? description : undefined },
  })

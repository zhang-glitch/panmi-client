import { pagedRequest } from './pagination'
import type { ResourceSummary, ResourceLink, ReportReason } from '@panmi/shared'
import { request } from './http'
import { withCancellation } from './cancellation'

const path = (id: string) => '/resource/' + encodeURIComponent(id)
export const getSummary = (id: string, signal: AbortSignal) =>
  withCancellation([signal], 10000, (deadline) =>
    request<ResourceSummary>(path(id), { signal: deadline }),
  )
export const getDetail = (id: string, signal: AbortSignal) =>
  withCancellation([signal], 10000, (deadline) =>
    request<ResourceLink>(path(id) + '/detail', { signal: deadline }),
  )
export const unlockResource = (id: string, expectedCost: number, key: string) =>
  withCancellation([], 15000, (signal) =>
    request<ResourceLink>(path(id) + '/unlock', {
      signal,
      method: 'POST',
      headers: { 'Idempotency-Key': key },
      body: { expectedCost },
    }),
  )
export const reportResource = (id: string, reason: ReportReason, description: string, key: string) =>
  request(path(id) + '/report', {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: { reason, description: reason === 'other' ? description : undefined },
  })

// 不可用资源仅保留标题快照，防止视图误读已下架记录的网盘信息。
export type Unlocked = {
  id: string
  title: string
  unlockedAt: string
} & ({ available: false } | { available: true; type: string; source: string })

export const getUnlocked = pagedRequest<Unlocked>('/resources/unlocked')

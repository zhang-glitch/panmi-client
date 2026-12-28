import { pagedRequest } from '../pagination'
import { request } from '../http'
export interface Limit {
  points: number
  type: 'single' | 'limited'
  maxUses: number
  perUser: number
  expiresAt: string
}
export interface Code extends Limit {
  id: string
  maskedCode: string
  canReveal: boolean
  used: number
  disabled: boolean
}
export interface Redemption {
  userId: string
  nickname: string
  points: number
  createdAt: string
}
export const codes = pagedRequest<Code>('/admin/redeem-codes')
export const createCode = (body: Limit & { code?: string }, key: string) =>
  request<Code & { code?: string }>('/admin/redeem-codes', {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': key },
  })
const path = (id: string) => '/admin/redeem-codes/' + encodeURIComponent(id)
export const updateCode = (id: string, body: Limit & { disabled?: boolean }) =>
  request<{ ok: true; row?: Code }>(path(id), { method: 'PUT', body })
export const revealCode = (id: string, signal: AbortSignal) =>
  request<{ code: string }>(path(id) + '/reveal', { method: 'POST', signal })
export const disable = (id: string) => request(path(id) + '/disable', { method: 'PUT' })
export const records = (id: string) => pagedRequest<Redemption>(path(id) + '/records')

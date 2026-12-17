import type { User } from '../auth'
import { pagedRequest } from '../pagination'
import { request } from '../http'
export interface Member extends User {
  balance: number
  status: 'active' | 'banned'
}
export const users = pagedRequest<Member>('/admin/users')
export const adjust = (id: string, delta: number, reason: string, key: string) =>
  request<{ balance: number }>('/admin/users/' + encodeURIComponent(id) + '/points', {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: { delta, reason },
  })
export const changeRole = (id: string, role: 'admin' | 'user', reason: string) =>
  request<Member>('/admin/users/' + encodeURIComponent(id) + '/role', {
    method: 'PUT',
    body: { role, reason },
  })
export const changeStatus = (id: string, status: string, reason: string) =>
  request<Member>('/admin/users/' + encodeURIComponent(id) + '/status', {
    method: 'PUT',
    body: { status, reason },
  })

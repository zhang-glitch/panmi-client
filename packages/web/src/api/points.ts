import { pagedRequest } from './pagination'
import { request } from './http'

export interface Balance {
  balance: number
  signedToday: boolean
}
export const getBalance = (signal?: AbortSignal) => request<Balance>('/points/balance', { signal })
export const signIn = (key: string) =>
  request('/points/signin', { method: 'POST', headers: { 'Idempotency-Key': key } })
export const redeem = (code: string, key: string) =>
  request<{ delta: number; balance: number }>('/points/redeem', {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: { code },
  })

export interface Transaction {
  id: string
  kind: 'signin' | 'tool' | 'redeem' | 'unlock' | 'adjust'
  delta: number
  balance: number
  createdAt: string
  note?: string
}

export const getTransactions = pagedRequest<Transaction>('/points/transactions')

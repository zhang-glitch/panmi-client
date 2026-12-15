import { request } from './http'

export interface Balance {
  balance: number
  signedToday: boolean
}
export const getBalance = () => request<Balance>('/points/balance')
export const signIn = (key: string) =>
  request('/points/signin', { method: 'POST', headers: { 'Idempotency-Key': key } })
export const redeem = (code: string, key: string) =>
  request('/points/redeem', { method: 'POST', headers: { 'Idempotency-Key': key }, body: { code } })

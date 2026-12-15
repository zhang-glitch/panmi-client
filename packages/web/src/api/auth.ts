import { request } from './http'

export interface User {
  id: string
  nickname: string
  role: 'admin' | 'user'
}
interface Scene {
  qrUrl: string
  expiresAt: string
  scene: string
  pollAfterMs: number
}
interface LoginState {
  status: 'waiting' | 'confirmed' | 'expired' | 'cancelled'
}

export const getCurrentUser = (signal?: AbortSignal) => request<User>('/me', { signal })
export const logout = () => request('/auth/logout', { method: 'POST' })
export const createScene = (signal: AbortSignal) =>
  request<Scene>('/auth/qrcode', { method: 'POST', signal })
export const pollScene = (scene: string, signal: AbortSignal) =>
  request<LoginState>('/auth/status', { method: 'POST', body: { scene }, signal })

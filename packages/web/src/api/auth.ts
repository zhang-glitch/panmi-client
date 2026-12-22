import type { LoginScene, LoginState } from '@panmi/shared'
import { request } from './http'

export interface User {
  id: string
  nickname: string
  avatar?: string
  role: 'admin' | 'user' | 'super_admin'
}

export const getCurrentUser = (signal?: AbortSignal) => request<User>('/me', { signal })
export const logout = () => request('/auth/logout', { method: 'POST' })
export const createScene = (signal: AbortSignal) =>
  request<LoginScene>('/auth/qrcode', { method: 'POST', signal })
export const pollScene = (scene: string, signal: AbortSignal) =>
  request<LoginState>('/auth/status', { method: 'POST', body: { scene }, signal })

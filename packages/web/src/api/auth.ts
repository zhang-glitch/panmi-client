import type { LoginScene, LoginState } from '@panmi/shared'
import { request } from './http'

export interface User {
  id: string
  nickname: string
  // null 表示轻量复核发现换人，进入个人中心时才加载新头像。
  avatar?: string | null
  balance?: number
  role: 'admin' | 'user' | 'super_admin'
}

export const getCurrentUser = (signal?: AbortSignal, lightweight = false) =>
  request<User>(lightweight ? '/me?avatar=0' : '/me', { signal })
export const logout = () => request('/auth/logout', { method: 'POST' })
export const createScene = (signal: AbortSignal) =>
  request<LoginScene>('/auth/qrcode', { method: 'POST', signal })
export const pollScene = (scene: string, signal: AbortSignal) =>
  request<LoginState>('/auth/status', { method: 'POST', body: { scene }, signal })

export const loginWithKey = (code: string, signal: AbortSignal) =>
  request<{ ok: true }>('/auth/dynamic-key', { method: 'POST', body: { code }, signal })

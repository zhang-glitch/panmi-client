import type { Page } from '@panmi/shared'
import { request } from './http'

export interface Note {
  id: string
  title: string
  body: string
  type?: 'tool' | 'redeem' | 'notice' | 'report'
  targetId?: string
  read?: boolean
}
interface MessagePage extends Page<Note> {
  snapshot?: string
}

export function getInbox(signedIn: boolean, cursor: string, signal: AbortSignal) {
  const endpoint = signedIn ? '/messages' : '/notices'
  return request<MessagePage>(endpoint + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''), {
    signal,
  })
}
export const getUnreadCount = () => request<{ count: number }>('/messages/unread-count')
export const markRead = (id: string) =>
  request('/messages/' + encodeURIComponent(id) + '/read', { method: 'PUT' })
export const markAllRead = (snapshot: string) =>
  request('/messages/read-all', { method: 'PUT', body: { snapshot } })

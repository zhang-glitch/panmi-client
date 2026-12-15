import type { Page } from '@panmi/shared'
import type { Ranking } from '../github'
import { request } from '../http'
import type { Board } from './config'
export interface Revision {
  repoId: number | null
  fullName: string
  usage: string | null
  hidden: boolean
  revision: number
  description?: string
}
export function previewBoard(board: Board, signal: AbortSignal) {
  const query =
    board.source === 'trending'
      ? { mode: 'trend', period: 'weekly', language: 'all' }
      : { mode: 'new', period: 'lastWeek' }
  return request<Ranking>('/admin/github/preview', { method: 'POST', body: { board, ...query }, signal })
}
const path = (id: string) => '/admin/github/' + encodeURIComponent(id) + '/content'
export function content(id: string, q: string, cursor: string, signal: AbortSignal) {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (cursor) params.set('cursor', cursor)
  return request<Page<Revision>>(path(id) + '?' + params, { signal })
}
export function saveContent(id: string, { repoId, fullName, usage, hidden, revision }: Revision) {
  return request<Revision>(path(id), {
    method: 'PUT',
    body: { repoId, fullName, usage, hidden, revision },
  })
}

import { request } from './http'
export type Mode = 'trend' | 'new' | 'active' | 'total' | 'fork'
export interface Repository {
  name: string
  owner: string
  url: string
  avatarUrl?: string | null
  description: string | null
  usage?: string | null
  stars: number
  forks?: number | null
  periodStars?: number | null
}
export interface Ranking {
  id: string
  name: string
  template: string
  mode: Mode
  period: string
  language?: string | null
  start: string | null
  end: string | null
  fetchedAt: string
  items: Repository[]
  stale: boolean
  partial: boolean
  links?: { web: string; api: string | null }
}
export function getRanking(board: string, signal: AbortSignal, params: URLSearchParams) {
  return request<Ranking>('/github/rankings/' + encodeURIComponent(board) + '/results?' + params, { signal })
}

import { request } from './http'

export interface Repository {
  name: string
  owner: string
  url: string
  description: string | null
  usage: string | null
  stars: number
}
interface Ranking {
  items: Repository[]
  partial: boolean
  stale: boolean
}

export const getRanking = (board: string, signal: AbortSignal) =>
  request<Ranking>('/github/rankings/' + encodeURIComponent(board) + '/results', { signal })

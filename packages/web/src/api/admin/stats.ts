import { request } from '../http'
export interface Statistics {
  days: { date: string; searches: number; unlocks: number }[]
  keywords: { word: string; count: number }[]
  sources: { name: string; attempts: number; successes: number; empty: number }[]
}
export const getStats = (signal: AbortSignal) => request<Statistics>('/admin/stats', { signal })

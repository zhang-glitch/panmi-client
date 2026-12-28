import { request } from '../http'
export type SourceKind = 'plugin' | 'channel' | 'unknown'
export interface SourceHealth {
  kind?: SourceKind
  name: string
  attempts: number
  successes: number
  empty: number
  timeouts: number
  failures: number
}
export interface SearchQuality {
  date: string
  version: number
  aggregations: number
  full: number
  empty: number
  partial: number
  failed: number
  cancelled: number
  retries: number
  under1s: number
  under3s: number
  under5s: number
  over5s: number
  pilot: number
  extraCalls: number
  improved: number
  newUnique: number
  aborted: number
  errors: number
  sources: SourceHealth[]
}
export interface Statistics {
  quality?: SearchQuality[]
  days: { date: string; searches: number; unlocks: number }[]
  keywords: { word: string; count: number }[]
  sources: { name: string; attempts: number; successes: number; empty: number }[]
}
export type StatsRange = '7' | '30' | '90' | 'all'
export const getStats = (signal: AbortSignal, range: StatsRange = '7') =>
  request<Statistics>('/admin/stats' + (range === '7' ? '' : '?range=' + range), { signal })

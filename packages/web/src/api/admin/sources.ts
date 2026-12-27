import { request } from '../http'
import type { SearchQuality } from './stats'
export type SourceType = 'channel' | 'plugin'
type Outcome = 'ok' | 'failed' | 'empty' | 'timeout'
export interface LiveSource {
  id: string
  kind: SourceType
  lastStatus: Outcome | 'unknown'
  lastAt?: number
  lastDurationMs: number
  consecutiveFailures: number
  circuit: 'open' | 'closed' | 'half_open'
  retryAt?: number
  skipped: number
}
export interface Snapshot {
  runtime: { version: number; sources: LiveSource[] } | null
  days: string[]
  history: Pick<SearchQuality, 'date' | 'version' | 'sources'>[]
}
export type Probe = { status: Outcome; durationMs: number; count: number; titles: string[] }
export function readSources(live: boolean, signal: AbortSignal) {
  return request<Snapshot | Pick<Snapshot, 'runtime'>>(
    '/admin/search-sources' + (live ? '?live=1' : ''),
    { signal },
  )
}
export function probeSource(kind: SourceType, id: string, keyword: string, signal: AbortSignal) {
  return request<Probe>('/admin/search-sources/probe', {
    method: 'POST',
    body: { kind, id, keyword },
    signal,
  })
}

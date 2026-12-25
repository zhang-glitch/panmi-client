import type { SiteFields } from './site'
import type { Options, Page } from '@panmi/shared'
import { request, webClient } from '../http'

interface NamedItem {
  id: string
  name: string
  enabled: boolean
}
export interface Source extends NamedItem {
  options?: Record<string, string>
}
export interface Category {
  code: string
  label: string
  enabled: boolean
  order: number
}
export interface Board extends NamedItem {
  order: number
  source?: 'search' | 'trending'
  template: string
  url?: string
}
export interface Sources {
  channels: Source[]
  plugins: Source[]
  panTypes: Category[]
}
export interface Search {
  search: { windowMs: number; cacheTTL: number; keywordBlacklist: string[]; keywordWhitelist: string[] }
}
export interface Rules {
  rules: { signin: number; toolApproved: number; detailUnlockCost: number }
}
export interface Tools {
  libraryIntro?: string
  categories: Category[]
  suggestedTags: string[]
  urlBlacklist: string[]
  dailySubmitLimit: number
}
export interface Rankings {
  githubBoards: Board[]
}
export interface Limit {
  guest: number
  user: number
}
export interface LimitRoute extends Limit {
  id: string
  name: string
  group?: string
  note?: string
  loginRecovery?: boolean
}
interface Limits {
  overrides: Record<string, Limit>
  dynamicKeyFailuresPerIp?: number
}
export interface Sections {
  limits: Limits
  sources: Sources
  search: Search
  rules: Rules
  tools: Tools
  rankings: Rankings
  site: SiteFields
}
export type Section = keyof Sections
export type Key = 'search_config' | 'points_config' | 'tool_config' | 'site_config' | 'rate_limit_config'
export type ConfigData = Partial<Sources & Search & Rules & Tools & Rankings & SiteFields & Limits> & {
  routes?: LimitRoute[]
  total?: LimitRoute
  defaultDynamicKeyFailuresPerIp?: number
  features?: { adReward: boolean; followReward: boolean }
  key: Key
  version?: number
  updatedAt: string
  updatedBy: string
}
export interface Catalog {
  token: string
  currentVersion: string | null
  pending: boolean
  canRollback: boolean
  syncedAt: string | null
  catalog: { upstreamVersion: string }
  customChannels: string[]
  unavailable: string[]
  skipped: string[]
  lastAdded: string[]
  changes: { group: keyof Sources; id: string; kind: string; applied: boolean }[]
}
export interface Snapshot<T> {
  data: T
  etag: string
  applied: boolean
}
export interface Audit {
  id: string
  adminId: string
  key: string
  reason: string
  action: string
  createdAt: string
  before: object
  after: object
}

// 保留服务端完整引号和弱标识。缺少版本时禁止以猜测值覆盖配置。
async function versioned<T>(path: string, options: Options<AbortSignal>): Promise<Snapshot<T>> {
  let etag: string | null = null,
    applied = false
  const data = await webClient((headers) => {
    etag = headers.get('ETag')
    applied = headers.get('X-Config-State') === 'applied'
  })<T>('/admin/' + path, options)
  if (!etag) throw Error('ETag')
  return { data, etag, applied }
}
export const readConfig = (key: Key, signal: AbortSignal) =>
  versioned<ConfigData>('config/' + key, { signal })
export const saveConfig = (key: Key, etag: string, value: object, signal: AbortSignal) =>
  versioned<ConfigData>('config/' + key, {
    method: 'PUT',
    headers: { 'If-Match': etag },
    body: { value },
    signal,
  })
export const previewCatalog = (signal: AbortSignal) => versioned<Catalog>('search-catalog', { signal })
export const syncCatalog = (
  preview: Snapshot<Catalog>,
  action: string,
  reason: string,
  signal: AbortSignal,
) =>
  versioned<ConfigData>('search-catalog', {
    method: 'POST',
    signal,
    headers: { 'If-Match': preview.etag },
    body: { token: preview.data.token, action, reason },
  })
export function audit(cursor: string, signal: AbortSignal, key: string) {
  const params = new URLSearchParams()
  if (key) params.set('key', key)
  if (cursor) params.set('cursor', cursor)
  return request<Page<Audit>>('/admin/audit?' + params, { signal })
}

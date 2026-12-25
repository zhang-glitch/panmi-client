export interface Resource {
  id: string
  title: string
  type: string
  source: string
  publishedAt?: string
  sizeBytes?: number
  isUnlocked: boolean
}

export interface ResourceSummary extends Resource {
  /** 仅登录用户的本人余额，用于解锁前提示。 */
  balance?: number
  cost: number
  reportStatus: 'none' | 'pending' | 'resolved' | 'ignored'
}
export interface ResourceLink {
  url: string
  extractionCode?: string
}
export type ReportReason = 'invalid' | 'password' | 'mismatch' | 'other'

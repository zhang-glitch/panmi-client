export type Theme = 'light' | 'dark' | 'system'
// 公开入口只含启用项和可展示的地址，管理端的素材键不下发。
export interface PublicQrEntry {
  id: string
  name: string
  shortName: string
  type: 'official_account' | 'mini_program' | 'other'
  description: string
  imageUrl: string
  order: number
}
export interface Config {
  points?: { signin: number; toolApproved: number; detailUnlockCost: number }
  site: {
    siteName: string
    slogan: string
    disclaimer: string
    firstVisitTip: string
    hotKeywords: string[]
    defaultTheme: Theme
    feedbackTarget: string
    insufficientPointsText: string
    qrCodes: PublicQrEntry[]
  }
  panTypes: { code: string; label: string; enabled: boolean }[]
  tools: {
    libraryIntro?: string
    suggestedTags?: string[]
    dailySubmitLimit?: number
    githubRankingVersion?: 2
    githubBoards?: { id: string; name: string; source?: 'trending' | 'search'; template?: string }[]
    categories: { code: string; label: string }[]
  }
}

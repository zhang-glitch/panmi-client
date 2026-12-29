export type Theme = 'light' | 'dark' | 'system'
// 公开入口只含启用项和可展示的地址，管理端的素材键不下发。
export interface PublicQrEntry {
  id: string
  name: string
  description: string
  imageUrl: string
  order: number
}
export interface Config {
  points?: { signin: number; toolApproved: number; detailUnlockCost: number }
  site: {
    authorEntryEnabled: boolean
    author?: {
      name: string
      tagline: string
      bio: string
      wechat: string
      resume: string
      links: Record<'GitHub' | '掘金' | '公众号' | '知乎', string>
    }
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

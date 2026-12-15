export type Theme = 'light' | 'dark' | 'system'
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
    qrCodes: { id: string; name: string; imageUrl: string }[]
  }
  panTypes: { code: string; label: string; enabled: boolean }[]
  tools: {
    suggestedTags?: string[]
    dailySubmitLimit?: number
    githubRankingVersion?: 2
    githubBoards?: { id: string; name: string; source?: 'trending' | 'search'; template?: string }[]
    categories: { code: string; label: string }[]
  }
}

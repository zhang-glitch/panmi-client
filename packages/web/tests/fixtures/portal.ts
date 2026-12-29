import type { Config, ResourceSummary } from '@panmi/shared'
import type { User } from '@/api/auth'

export const user: User = { id: 'one', nickname: '读者', role: 'user' }
export const resource: ResourceSummary = {
  id: 'file',
  title: '配色',
  type: 'a',
  source: '示例',
  cost: 2,
  isUnlocked: false,
  reportStatus: 'none',
}
export const config: Config = {
  site: {
    authorEntryEnabled: false,
    siteName: '测试站点',
    slogan: '找资料',
    disclaimer: '仅供测试',
    firstVisitTip: '初次访问',
    hotKeywords: ['默认热词'],
    defaultTheme: 'light',
    feedbackTarget: 'https://example.test',
    insufficientPointsText: '',
    qrCodes: [
      {
        description: '测试说明',
        order: 1,
        id: 'q',
        name: '测试码',
        imageUrl: '/test.png',
      },
    ],
  },
  panTypes: [
    { code: 'a', label: '甲盘', enabled: true },
    { code: 'b', label: '乙盘', enabled: false },
  ],
  tools: {
    categories: [{ code: 'pic', label: '图像' }],
    libraryIntro: '',
    dailySubmitLimit: 5,
    suggestedTags: ['图像', '开源'],
    githubBoards: [
      { id: 'top', name: '热门', source: 'search', template: 'paper' },
      { id: 'new', name: '最新', source: 'search', template: 'paper' },
    ],
  },
}

import { test as base, expect } from '@playwright/test'
import { existsSync } from 'node:fs'
import type { Config } from '@panmi/shared'

const config: Config = {
  site: {
    siteName: '盘觅',
    slogan: '搜索云端，发现好资料',
    disclaimer: '本站不存储文件',
    firstVisitTip: '欢迎试用搜索',
    hotKeywords: ['星空', '摄影', '旅行', '配色'],
    defaultTheme: 'system',
    feedbackTarget: '',
    qrCodes: [],
    insufficientPointsText: '',
  },
  points: { signin: 1, toolApproved: 3, detailUnlockCost: 1 },
  panTypes: [
    { code: 'drive', label: '测试网盘', enabled: true },
    { code: 'cloud', label: '云盘乙', enabled: true },
  ],
  tools: {
    categories: [{ code: 'design', label: '设计' }],
    suggestedTags: ['开源', '设计'],
    githubRankingVersion: 2,
    githubBoards: [
      { id: 'weekly', name: '每周趋势', source: 'trending', template: 'launch' },
      { id: 'dev', name: '开发工具榜', source: 'search', template: 'code' },
    ],
  },
}
const first = {
  id: 'alpha',
  title: '星空摄影指南',
  type: 'drive',
  source: '公开样本',
  isUnlocked: false,
}
const link = { url: 'https://example.org/sample', extractionCode: 'demo' }
const user = { id: 'test-reader', nickname: '读者', role: 'user' }

export const test = base.extend<{ calls: string[] }>({
  calls: async ({ page, baseURL }, use) => {
    const calls: string[] = []
    const errors: string[] = []
    let signedIn = false
    let retryPage = true
    let unlocked = false
    let balance = 4
    let signedToday = true
    const transactions: {
      id: string
      kind: string
      delta: number
      balance: number
      createdAt: string
    }[] = []
    function credit(kind: string, delta: number) {
      balance += delta
      transactions.unshift({ id: kind, kind, delta, balance, createdAt: '2026-12-15T04:00:00Z' })
      return replyBalance()
    }
    function replyBalance() {
      return { balance, signedToday }
    }
    let read = false
    // 站点公告在公开入口和本人消息中共用同一份发布状态。
    const notice = { id: 'notice', title: '公告示例', body: '消息正文' }
    const events = ['tool', 'redeem', 'report'].map((type, i) => ({
      id: type,
      type,
      title: ['投稿审核', '兑换到账', '举报结案'][i],
      body: '处理结果',
      targetId: 'alpha',
      read: true,
    }))
    let saved = false
    const tool = {
      id: 'product',
      name: '样例工具',
      url: 'https://example.org/tool',
      description: '工具示例',
      tags: ['开源'],
      submitterName: '读者',
      category: 'design',
    }
    let initial = true
    let submission: Record<string, unknown> | undefined
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== baseURL) return route.abort()
      // 独立检出无部署素材时只用合成底图测试画布和下载，不读私库。
      if (url.pathname.startsWith('/ranking-art/') && !existsSync('dist' + url.pathname))
        return route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1440"><rect width="1080" height="1440" fill="white"/></svg>',
        })
      if (!url.pathname.startsWith('/api/')) return route.continue()
      const path = url.pathname.slice(4)
      const key = request.method() + ' ' + path
      calls.push(key)
      const reply = (json: unknown, status = 200) => route.fulfill({ json, status })
      switch (key) {
        case 'GET /config/public':
          return reply(config)
        case 'GET /me':
          return signedIn ? reply(user) : reply({ code: 'LOGIN_REQUIRED' }, 401)
        case 'GET /search/hot-keywords':
          return reply({ items: config.site.hotKeywords })
        case 'GET /search/suggest':
          return reply({ items: [first.title] })
        case 'GET /search':
          if (url.searchParams.get('cursor') === 'next') {
            if (retryPage) {
              retryPage = false
              return reply({ code: 'BUSY', message: '续页失败' }, 503)
            }
            return reply({ items: [{ ...first, id: 'beta', title: '夜景实拍' }] })
          }
          return reply({
            items: [{ ...first, isUnlocked: unlocked }],
            partial: true,
            nextCursor: 'next',
          })
        case 'GET /resource/low':
          if (!signedIn) {
            balance = 0
            signedToday = false
          }
          return reply({ ...first, id: 'low', cost: 1, isUnlocked: unlocked, reportStatus: 'none' })
        case 'POST /resource/low/unlock':
          if (!signedIn || balance < 1 || unlocked) return reply({}, 409)
          balance--
          unlocked = true
          return reply({ ...link, balance, charged: 1 })
        case 'GET /resource/low/detail':
          return unlocked ? reply(link) : reply({}, 403)
        case 'GET /resource/alpha':
          return reply({ ...first, isUnlocked: unlocked, cost: 1, reportStatus: 'none' })
        case 'POST /auth/qrcode':
          return reply({
            scene: 'test-only',
            expiresAt: new Date(Date.now() + 300000).toISOString(),
            pollAfterMs: 1000,
            qrUrl: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
          })
        case 'POST /auth/dynamic-key':
          if (request.postDataJSON().code !== 'ANBKY2')
            return reply({ message: '密钥错误或已失效' }, 401)
          signedIn = true
          return reply({ ok: true })
        case 'POST /auth/status':
          signedIn = true
          return reply({ status: 'confirmed' })
        case 'POST /resource/alpha/unlock':
          if (!signedIn || request.postDataJSON().expectedCost !== 1)
            return reply({ code: 'INVALID_INPUT' }, 400)
          unlocked = true
          return reply({ ...link, balance: 4, charged: 1 })
        case 'GET /resource/alpha/detail':
          return unlocked ? reply(link) : reply({ code: 'LOCKED' }, 403)
        case 'POST /resource/alpha/report':
          return reply({ ok: true })
        case 'GET /tools/favorites':
          return reply({
            items: [
              ...(initial
                ? [
                    {
                      id: 'demo',
                      name: '图像编辑',
                      description: '合成示例',
                      url: 'https://example.test/',
                    },
                  ]
                : []),
              ...(saved ? [{ ...tool, isFavorite: true }] : []),
            ],
          })
        case 'PUT /tools/product/favorite':
        case 'DELETE /tools/product/favorite':
          saved = request.method() === 'PUT'
          return reply({ done: true })
        case 'DELETE /tools/demo/favorite':
          initial = false
          return reply({ done: true })
        case 'GET /tools/mine':
          return reply({ items: submission ? [submission] : [] })
        case 'POST /tools':
          if (!request.headers()['idempotency-key']) return reply({}, 400)
          if (request.postDataJSON().url === tool.url)
            return reply(
              {
                code: 'TOOL_DUPLICATE',
                message: '请修改',
                fields: { url: '该网址已收录或正在审核，请勿重复提交。' },
              },
              409,
            )
          submission = {
            id: 'new',
            candidate: request.postDataJSON(),
            status: 'pending',
            visible: false,
            revision: 1,
            createdAt: '2026-12-15T04:00:00Z',
          }
          return reply(submission)
        case 'POST /auth/logout':
          signedIn = false
          return reply({ done: true })
        case 'GET /tools':
          return reply({
            items: url.searchParams.get('tag') === '设计' ? [] : [{ ...tool, isFavorite: saved }],
          })
        case 'GET /github/rankings/dev/results':
        case 'GET /github/rankings/weekly/results': {
          const trend = path.includes('weekly')
          return reply({
            id: trend ? 'weekly' : 'dev',
            name: trend ? '每周趋势' : '开发工具榜',
            fetchedAt: '2026-12-15T05:00:00Z',
            period: url.searchParams.get('period'),
            language: url.searchParams.get('language'),
            links: trend
              ? { web: 'https://github.com/trending', api: null }
              : {
                  web: 'https://github.com/search?q=C%2B%2B',
                  api: 'https://api.github.com/search/repositories?q=C%2B%2B',
                },
            items: Array.from({ length: trend ? 3 : 10 }, (_, i) => ({
              name: i ? 'project-' + i : 'sample',
              owner: 'demo',
              description: 'Repository for testing',
              stars: 120010 - i,
              periodStars: trend ? 7 + i : null,
              forks: 31 - i,
              url: 'https://github.com/demo/' + (i ? 'project-' + i : 'sample'),
            })),
          })
        }
        case 'GET /notices/latest':
          return reply({ notice: null })
        case 'GET /notices':
          return reply({ items: [notice] })
        case 'GET /resources/unlocked':
          return reply({
            items: unlocked
              ? [{ ...first, id: 'low', available: true, unlockedAt: '2026-12-15T04:00:00Z' }]
              : [],
          })
        case 'GET /points/transactions':
          return reply({ items: transactions })
        case 'POST /points/signin':
          if (signedToday) return reply({}, 409)
          signedToday = true
          return reply(credit('signin', 1))
        case 'POST /points/redeem':
          if (request.postDataJSON().code !== 'DEMO')
            return reply({ message: '兑换码已过期', code: 'CODE_INVALID' }, 400)
          credit('redeem', 3)
          return reply({ transactionId: 'r', delta: 3, balance })
        case 'GET /points/balance':
          return reply(replyBalance())
        case 'GET /messages/unread-count':
          return reply({ count: read ? 0 : 1 })
        case 'GET /messages':
          return reply({
            items: [{ ...notice, type: 'notice', read }, ...events],
            snapshot: 'test',
          })
        case 'PUT /messages/notice/read':
          read = true
          return reply({ ok: true })
        default:
          errors.push('未声明的接口 ' + key)
          return reply({ code: 'NOT_FOUND' }, 404)
      }
    })
    await use(calls)
    expect(errors).toEqual([])
  },
})
export { expect }

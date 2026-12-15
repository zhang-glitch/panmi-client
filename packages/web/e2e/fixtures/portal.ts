import { test as base, expect } from '@playwright/test'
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
  },
  points: { signin: 1, toolApproved: 3, detailUnlockCost: 1 },
  panTypes: [{ code: 'drive', label: '测试网盘', enabled: true }],
  tools: {
    categories: [{ code: 'design', label: '设计' }],
    githubBoards: [{ id: 'weekly', name: '每周趋势', source: 'trending' }],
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
    let submission: Record<string, unknown> | undefined
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== baseURL) return route.abort()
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
              { id: 'demo', name: '图像编辑', description: '合成示例', url: 'https://example.test/' },
            ],
          })
        case 'DELETE /tools/demo/favorite':
          return reply({ done: true })
        case 'GET /tools/mine':
          return reply({ items: submission ? [submission] : [] })
        case 'POST /tools':
          if (!request.headers()['idempotency-key']) return reply({}, 400)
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
            items: [{ name: '样例工具', url: 'https://example.org/tool', description: '工具示例' }],
          })
        case 'GET /github/rankings/weekly/results':
          return reply({
            items: [{ name: 'sample', owner: 'demo', stars: 10, url: 'https://github.com/demo/sample' }],
          })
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
            items: [{ id: 'notice', title: '公告示例', body: '消息正文', read }],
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

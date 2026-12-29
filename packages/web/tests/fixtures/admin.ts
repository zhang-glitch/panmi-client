export const sourceStatus = {
  days: Array.from({ length: 30 }, (_, i) =>
    new Date(Date.UTC(2026, 11, 27 - i)).toISOString().slice(0, 10),
  ),
  runtime: {
    version: 1,
    sources: [
      {
        kind: 'channel',
        id: 'main',
        lastStatus: 'ok',
        lastAt: 1798315200000,
        lastDurationMs: 348,
        consecutiveFailures: 0,
        circuit: 'closed',
        skipped: 0,
      },
      {
        kind: 'plugin',
        id: 'cyg',
        lastStatus: 'timeout',
        lastAt: 1798315200000,
        lastDurationMs: 2500,
        consecutiveFailures: 3,
        circuit: 'open',
        retryAt: 1798315230000,
        skipped: 2,
      },
    ],
  },
  history: [
    {
      date: '2026-12-27',
      version: 1,
      sources: [
        { kind: 'channel', name: 'main', attempts: 8, successes: 7, empty: 2, failures: 1, timeouts: 0 },
        { kind: 'plugin', name: 'cyg', attempts: 10, successes: 6, empty: 0, failures: 1, timeouts: 3 },
        { kind: 'plugin', name: 'main', attempts: 6, successes: 0, empty: 0, failures: 6, timeouts: 0 },
      ],
    },
    {
      date: '2026-12-27',
      version: 2,
      sources: [
        { kind: 'channel', name: 'main', attempts: 2, successes: 2, empty: 0, failures: 0, timeouts: 0 },
      ],
    },
    {
      date: '2026-12-13',
      version: 1,
      sources: [
        {
          kind: 'channel',
          name: 'main',
          attempts: 10,
          successes: 10,
          empty: 1,
          failures: 0,
          timeouts: 0,
        },
      ],
    },
  ],
}
export const searchConfig = {
  key: 'search_config',
  version: 1,
  channels: [
    { id: 'main', name: '主频道', enabled: true },
    { id: 'lost', name: '下架频道', enabled: true },
    { id: 'mine', name: 'mine', enabled: false },
  ],
  plugins: [
    { id: 'cyg', name: '查询', enabled: false },
    { id: 'aipan', name: '参数', enabled: false, options: { cookie: '***' } },
  ],
  panTypes: [
    { code: 'a', label: '甲盘', enabled: true, order: 2 },
    { code: 'b', label: '乙盘', enabled: true, order: 1 },
  ],
  search: { windowMs: 2500, cacheTTL: 60, keywordBlacklist: [], keywordWhitelist: [] },
}
export const catalog = {
  currentVersion: 'old',
  syncedAt: '2026-01-01',
  catalog: { upstreamVersion: 'next' },
  token: 'token',
  customChannels: ['mine'],
  unavailable: ['channels:lost'],
  skipped: ['channels:lost'],
  lastAdded: [],
  canRollback: true,
  pending: true,
  changes: [
    { group: 'channels', kind: 'conflict', id: 'mine', applied: false },
    { group: 'plugins', kind: 'added', id: 'new', applied: true },
  ],
}
export const trend = {
  id: 'trend',
  source: 'trending' as const,
  template: 'launch',
  name: '趋势榜',
  order: 1,
  enabled: true,
}
export const board = {
  id: 'dev',
  source: 'search' as const,
  template: 'code',
  name: '开发榜',
  order: 2,
  enabled: true,
  url: 'https://github.com/search?q=topic:dev',
}
export const toolConfig = {
  key: 'tool_config',
  libraryIntro: '',
  categories: [{ code: 'game', label: '游戏', order: 1, enabled: true }],
  githubBoards: [trend, board],
  suggestedTags: ['开发'],
  urlBlacklist: [],
  dailySubmitLimit: 5,
}
export const pointsConfig = {
  key: 'points_config',
  rules: { signin: 1, toolApproved: 3, detailUnlockCost: 1, adReward: 2 },
}
export const revision = { repoId: 7, fullName: 'org/repo', revision: 1, usage: '旧用途', hidden: false }
export const gift = {
  id: 'gift',
  type: 'single' as const,
  points: 5,
  maskedCode: 'G***T',
  used: 0,
  maxUses: 1,
  perUser: 1,
  disabled: false,
  expiresAt: '2099-02-01T16:00:00Z',
}

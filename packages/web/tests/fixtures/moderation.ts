import type { Report } from '@/api/admin/reports'
import type { ReviewItem } from '@/api/admin/review'
import type { Statistics } from '@/api/admin/stats'
const createdAt = '2026-12-15T16:30:00Z'
export const online = {
  name: '图片压缩',
  category: 'pic',
  url: 'https://example.test/images',
  tags: ['图像'],
  description: '批量压缩图片，无需上传',
}
export const candidate = {
  ...online,
  name: '图片压缩与转换',
  url: 'https://example.test/images/convert?format=webp&mode=lossless',
  tags: ['图像', '转换'],
  description: '批量压缩图片，支持多种格式互转',
}
export const reviewItem: ReviewItem = {
  id: 'tool',
  revision: 7,
  submittedBy: 'writer',
  submitterName: '小青',
  approved: online,
  candidate,
  createdAt,
  visible: true,
  status: 'pending',
}
export const report: Report = {
  id: 'r',
  resourceId: 'file',
  title: '摄影入门课程与练习素材',
  reason: 'password',
  status: 'pending',
  description: '分享页提示提取码不匹配',
  reporterName: '小林',
  reporterId: 'reader',
  createdAt,
}
export const closed: Report = {
  ...report,
  id: 'c',
  title: '设计资源合集',
  reason: 'invalid',
  status: 'resolved',
  description: undefined,
  result: '已隐藏失效资源',
}
export const inspected = {
  report,
  available: true,
  url: 'https://example.test/private',
  extractionCode: 'PX42',
}
export const stats: Statistics = {
  quality: [],
  days: [120, 130, 200, 110, 256, 102, 150].map((searches, i) => ({
    date: '2026-12-' + (10 + i),
    searches,
    unlocks: 5 * i,
  })),
  keywords: [
    { word: '摄影', count: 240 },
    { word: '前端开发', count: 180 },
    { word: '设计', count: 90 },
  ],
  sources: [
    { name: '公开索引', attempts: 12, successes: 11, empty: 1 },
    { name: '资源频道', attempts: 10, successes: 6, empty: 3 },
    { name: '备用来源', attempts: 0, successes: 0, empty: 0 },
  ],
}

// 按日、版本分桶，刻意使用不同聚合量以检查加权口径。
export const quality = [
  {
    date: '2026-12-16',
    version: 4,
    aggregations: 100,
    full: 72,
    empty: 5,
    partial: 20,
    failed: 2,
    cancelled: 1,
    retries: 2,
    under1s: 52,
    under3s: 30,
    under5s: 15,
    over5s: 3,
    sources: [
      {
        name: '公开索引',
        kind: 'plugin' as const,
        attempts: 100,
        successes: 90,
        empty: 9,
        timeouts: 7,
        failures: 3,
      },
      {
        name: '备用来源',
        kind: 'channel' as const,
        attempts: 10,
        successes: 0,
        empty: 0,
        timeouts: 8,
        failures: 2,
      },
    ],
  },
  {
    date: '2026-12-15',
    version: 4,
    aggregations: 10,
    full: 10,
    empty: 0,
    partial: 0,
    failed: 0,
    cancelled: 0,
    retries: 0,
    under1s: 1,
    under3s: 9,
    under5s: 0,
    over5s: 0,
    sources: [
      {
        name: '公开索引',
        kind: 'plugin' as const,
        attempts: 10,
        successes: 10,
        empty: 1,
        timeouts: 0,
        failures: 0,
      },
    ],
  },
  {
    date: '2026-12-14',
    version: 3,
    aggregations: 10,
    full: 8,
    empty: 0,
    partial: 1,
    failed: 0,
    cancelled: 1,
    retries: 1,
    under1s: 2,
    under3s: 7,
    under5s: 0,
    over5s: 1,
    sources: [
      {
        name: '测试频道',
        kind: 'channel' as const,
        attempts: 10,
        successes: 9,
        empty: 0,
        timeouts: 0,
        failures: 1,
      },
    ],
  },
]

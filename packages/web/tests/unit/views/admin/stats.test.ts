import { test, expect } from 'vitest'
import { summarize } from '@/views/admin/stats/stats'
import { stats } from '../../../fixtures/moderation'
test('按日累加，热词按最高值归一，空结果和无尝试分别统计', () => {
  const data = summarize(stats)
  expect(data).toMatchObject({ searches: 1068, unlocks: 105 })
  expect(data.hot.map((x) => x.percent)).toEqual([100, 75, 37.5])
  expect(data.rates.map((x) => x.value)).toEqual(['91.7%', '60%', '暂无数据'])
  expect(data.rates[0].detail).toContain('空结果 1')
})
test('零成功率有分母，空榜无占位项', () => {
  const data = summarize({
    days: [],
    quality: [],
    keywords: [],
    sources: [{ name: '甲', successes: 0, attempts: 3, empty: 3 }],
  })
  expect(data).toMatchObject({ searches: 0, unlocks: 0, hot: [], rates: [{ percent: 0, value: '0%' }] })
})

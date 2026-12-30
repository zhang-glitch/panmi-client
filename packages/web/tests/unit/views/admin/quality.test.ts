import { test, expect } from 'vitest'
import { qualitySummary } from '@/views/admin/stats/quality'
import { quality } from '../../../fixtures/moderation'

test('按次数汇总并区分零成功和没有分母', () => {
  const { health, metrics, latency } = qualitySummary(quality)
  expect(metrics.map((m) => m[1])).toEqual(['120', '79.2%', '17.5%', '1.7%'])
  expect(latency.map((t) => t.count)).toEqual([55, 46, 15, 4])
  expect(health.map((s) => s.name)).toEqual(['公开索引', '备用来源', '测试频道'])
  expect(health[0]).toMatchObject({ successRate: '90.9%', emptyRate: '10%', timeouts: 7, failures: 3 })
  expect(health[1]).toMatchObject({ successRate: '0%', emptyRate: '—' })
})
test('无样本不伪造成功率或改善收益', () => {
  const empty = qualitySummary([])
  expect(empty.latency.every((t) => t.width === 0 && t.percent === '—')).toBe(true)
})

test('同名插件、频道和明确标注为 unknown 的来源分别汇总', () => {
  const src = quality[0].sources[0]
  const { health } = qualitySummary([
    { ...quality[0], sources: [src, { ...src, kind: 'channel' }, { ...src, kind: 'unknown' as const }] },
  ])
  expect(health.map((row) => row.kind).sort()).toEqual(['channel', 'plugin', 'unknown'])
  expect(health.every((row) => row.attempts === src.attempts)).toBe(true)
})

import type { Statistics } from '@/api/admin/stats'
export interface Metric {
  name: string
  value: string
  percent: number
  detail?: string
}
export function summarize({ days, keywords, sources, quality }: Statistics) {
  // 服务端按北京时间提供含今天的七个自然日，日期直接显示，避免浏览器时区造成偏移。
  const searches = days.reduce((sum, d) => sum + d.searches, 0)
  const unlocks = days.reduce((sum, d) => sum + d.unlocks, 0)
  const max = Math.max(1, ...keywords.map((k) => k.count))
  const hot = keywords.map(({ word, count }) => ({
    name: word,
    value: String(count),
    percent: (100 * count) / max,
  }))
  const rates = sources.map(({ name, successes, attempts, empty }) => {
    // 没有尝试与尝试后全部失败要分别呈现。
    const percent = attempts ? (100 * successes) / attempts : 0
    return {
      name,
      percent,
      value: attempts ? Number(percent.toFixed(1)) + '%' : '暂无数据',
      detail: '成功 ' + successes + ' / 尝试 ' + attempts + ' · 空结果 ' + empty,
    }
  })
  return { searches, unlocks, hot, rates, days, quality }
}

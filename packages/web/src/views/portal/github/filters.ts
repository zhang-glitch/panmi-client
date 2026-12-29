import type { Mode } from '@/api/github'
import { languages } from '@/modules/github/ranking'
const choices = {
  trend: ['weekly', 'daily', 'monthly'],
  new: [
    'lastWeek',
    'today',
    'yesterday',
    'thisWeek',
    'thisMonth',
    'lastMonth',
    'day30',
    'day90',
    'year1',
  ],
  active: ['day7', 'day1', 'day30', 'day90', 'month6', 'year1'],
  total: ['all'],
  fork: ['all', 'thisWeek', 'lastWeek', 'thisMonth', 'lastMonth', 'day30', 'year1'],
}
export function filters(trending: boolean, query: Record<string, unknown>) {
  const available: Mode[] = trending ? ['trend'] : ['new', 'active', 'total', 'fork']
  const mode = available.find((m) => m === query.mode) ?? available[0]
  const ranges = choices[mode]
  const period = ranges.find((p) => p === query.period) ?? ranges[0]
  const language = Object.keys(languages).find((l) => l === query.language) ?? 'all'
  const params = new URLSearchParams()
  params.set('mode', mode)
  params.set('period', period)
  if (trending) params.set('language', language)
  return { mode, period, language, available, ranges, params }
}

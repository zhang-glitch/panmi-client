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
export function filters(v2: boolean, trending: boolean, query: Record<string, unknown>) {
  const available: Mode[] = trending ? ['trend'] : v2 ? ['new', 'active', 'total', 'fork'] : ['new']
  const mode = available.find((m) => m === query.mode) ?? available[0]
  const ranges = v2 ? choices[mode] : ['lastWeek', 'thisWeek', 'lastMonth', 'all']
  const period = ranges.find((p) => p === query.period) ?? ranges[0]
  const language = Object.keys(languages).find((l) => l === query.language) ?? 'all'
  const params = new URLSearchParams()
  if (v2) params.set('mode', mode)
  params.set('period', period)
  if (trending) params.set('language', language)
  return { mode, period, language, available, ranges, params }
}

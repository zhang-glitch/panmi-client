import type { SearchQuality, SourceHealth } from '@/api/admin/stats'

type Field = Exclude<keyof SearchQuality, 'date' | 'version' | 'sources'>
export function rate(n: number, d: number) {
  return d ? Number(((100 * n) / d).toFixed(1)) + '%' : '—'
}
function average(n: number, d: number) {
  return d ? String(Number((n / d).toFixed(2))) : '—'
}

// 先合并次数再计算比例，避免小样本日期和大流量日期权重相同。零次成功没有空结果率。
export function qualitySummary(rows: SearchQuality[]) {
  const sum = (key: Field) => rows.reduce((n, row) => n + row[key], 0)
  const total = sum('aggregations')
  // 旧记录在汇总入口统一归类，筛选与计数使用同一个非空类型。
  const sources = new Map<string, Required<SourceHealth>>()
  for (const row of rows) {
    for (const source of row.sources) {
      const kind = source.kind ?? 'unknown'
      const id = kind + ':' + source.name
      const item = sources.get(id) ?? {
        kind,
        name: source.name,
        attempts: 0,
        successes: 0,
        empty: 0,
        failures: 0,
        timeouts: 0,
      }
      for (const key of ['attempts', 'successes', 'empty', 'failures', 'timeouts'] as const)
        item[key] += source[key]
      sources.set(id, item)
    }
  }
  const health = [...sources.values()]
    .sort((a, b) => b.attempts - a.attempts || a.name.localeCompare(b.name))
    .map((s) => ({
      ...s,
      successRate: rate(s.successes, s.attempts),
      emptyRate: rate(s.empty, s.successes),
    }))
  const metrics = [
    ['实际聚合', String(total), '配置重试 ' + sum('retries') + ' 次'],
    ['完整返回率', rate(sum('full') + sum('empty'), total), '其中空结果 ' + sum('empty') + ' 次'],
    ['部分返回率', rate(sum('partial'), total), '部分返回 ' + sum('partial') + ' 次'],
    [
      '全部失败率',
      rate(sum('failed'), total),
      '失败 ' + sum('failed') + ' 次 · 取消 ' + sum('cancelled') + ' 次',
    ],
  ]
  const times: [Field, string][] = [
    ['under1s', '不足 1 秒'],
    ['under3s', '1 至不足 3 秒'],
    ['under5s', '3 至不足 5 秒'],
    ['over5s', '5 秒及以上'],
  ]
  const latency = times.map(([key, label]) => ({
    label,
    count: sum(key),
    percent: rate(sum(key), total),
    width: total ? (100 * sum(key)) / total : 0,
  }))
  const pilot = sum('pilot'),
    calls = sum('extraCalls'),
    improved = sum('improved'),
    added = sum('newUnique')
  const impact = [
    ['有新增的补搜', rate(improved, pilot), improved + ' / ' + pilot + ' 次'],
    ['每次调用新增', average(added, calls), added + ' 条 · ' + calls + ' 次调用'],
    [
      '每次改善所需调用',
      average(calls, improved),
      '取消 ' + sum('aborted') + ' 次 · 异常 ' + sum('errors') + ' 次',
    ],
  ]
  return { health, metrics, latency, pilot, impact }
}

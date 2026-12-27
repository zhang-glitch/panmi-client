import { computed, onScopeDispose, reactive, ref, shallowRef, watch, type Ref } from 'vue'
import { readSources, type LiveSource, type Snapshot } from '@/api/admin/sources'
import { useAction } from '@/modules/admin/useAction'
import { formatDate } from '@/utils/format'
import { rate } from '../../stats/quality'

export const statusText = {
  ok: '有结果',
  empty: '空结果',
  failed: '失败',
  timeout: '超时',
  unknown: '待调用',
}
export const orders = {
  catalog: '目录顺序',
  issues: '异常优先',
  calls: '调用最多',
  low: '可用度最低',
  hits: '有结果率最高',
  slow: '最近响应最慢',
}
export type Order = keyof typeof orders
export const timeText = (at: number) =>
  new Date(at).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
function counters() {
  return { attempts: 0, successes: 0, empty: 0, failures: 0, timeouts: 0 }
}
type Counts = ReturnType<typeof counters>
function bucket() {
  return { total: counters(), byDay: new Map<string, Counts>() }
}
// 同日多版本先合并计数；未分类数据保留在统计页，不能只靠 ID 猜测归属。
function aggregate(history: Snapshot['history'], days: string[]) {
  const records = new Map<string, ReturnType<typeof bucket>>()
  for (const row of history) {
    if (!days.includes(row.date)) continue
    for (const s of row.sources) {
      const key = s.kind + ':' + s.name
      const record = records.get(key) ?? bucket()
      const day = record.byDay.get(row.date) ?? counters()
      for (const field of ['attempts', 'successes', 'empty', 'failures', 'timeouts'] as const) {
        day[field] += s[field]
        record.total[field] += s[field]
      }
      record.byDay.set(row.date, day)
      records.set(key, record)
    }
  }
  return records
}
export function report(record: ReturnType<typeof bucket> | undefined, live: LiveSource | undefined) {
  const total = record?.total ?? counters()
  const { attempts, successes, failures, timeouts, empty } = total
  const trouble = failures + timeouts
  const cooling = !!live && live.circuit !== 'closed'
  const issue = cooling || !!live?.consecutiveFailures || trouble > 0
  const rank = {
    catalog: 0,
    issues: (cooling ? 2 : issue ? 1 : 0) + trouble / (attempts + 1),
    calls: attempts,
    low: attempts ? -successes / attempts : -2,
    hits: attempts ? (successes - empty) / attempts : -1,
    slow: live?.lastAt ? live.lastDurationMs : -1,
  }
  return {
    ...total,
    available: rate(successes, attempts),
    hit: rate(successes - empty, attempts),
    emptyRate: rate(empty, successes),
    byDay: record?.byDay,
    live,
    issue,
    rank,
    cooling,
  }
}
export type Report = ReturnType<typeof report>

export function useHealth(version: Ref<number | undefined>) {
  const period = ref(7)
  const runtime = shallowRef<Snapshot['runtime']>(null)
  const history = shallowRef<Pick<Snapshot, 'days' | 'history'>>({ days: [], history: [] })
  const { busy, error, run } = useAction()
  const refreshed = ref('')
  let historyDay = ''
  let pending = false
  function refresh() {
    pending = true
    return update()
  }
  function update() {
    return run(async (signal) => {
      // 保存可能与轮询重叠。合并期间的刷新请求，在当前请求结束后补读一次。
      do {
        const day = formatDate(new Date().toISOString())
        const live = !pending && historyDay === day
        pending = false
        // 完整读取失败时保留旧数据，下一轮仍需重试历史。
        if (!live) historyDay = ''
        const next = await readSources(live, signal)
        runtime.value = next.runtime
        if ('history' in next) {
          history.value = { days: next.days, history: next.history }
          historyDay = day
          refreshed.value = timeText(Date.now())
        }
      } while (pending && !signal.aborted)
    })
  }
  watch(
    version,
    () => {
      if (version.value) void refresh()
    },
    { immediate: true },
  )
  // 正常轮询只读取运行状态，跨北京时间零点后自动重读统计区间。
  const timer = setInterval(() => {
    if (version.value && !document.hidden) void update()
  }, 30000)
  onScopeDispose(() => clearInterval(timer))
  const days = computed(() => history.value.days.slice(0, period.value).reverse())
  const records = computed(() => aggregate(history.value.history, days.value))
  const stats = computed(() => {
    const current = new Map(runtime.value?.sources.map((s) => [s.kind + ':' + s.id, s]))
    return new Map(
      [...new Set([...current.keys(), ...records.value.keys()])].map((k) => [
        k,
        report(records.value.get(k), current.get(k)),
      ]),
    )
  })
  const blank = report(undefined, undefined)
  function get(group: string, id: string) {
    return stats.value.get((group === 'channels' ? 'channel:' : 'plugin:') + id) ?? blank
  }
  return reactive({ busy, error, refresh, period, refreshed, runtime, days, get, version })
}
export type Health = ReturnType<typeof useHealth>

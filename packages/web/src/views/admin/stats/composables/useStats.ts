import { shallowRef } from 'vue'
import { getStats, type StatsRange } from '@/api/admin/stats'
import { useAction } from '@/modules/admin/useAction'
import { summarize } from '../stats'
export function useStats() {
  const { run, busy, error } = useAction()
  const data = shallowRef<ReturnType<typeof summarize>>()
  const range = shallowRef<StatsRange>('7')
  function refresh() {
    return run(async (signal) => {
      const stats = await getStats(signal, range.value)
      if (!signal.aborted) data.value = summarize(stats)
    })
  }
  refresh()
  function select(next: StatsRange) {
    if (busy.value || range.value === next) return
    range.value = next
    data.value = undefined
    refresh()
  }
  return { data, busy, error, refresh, range, select }
}

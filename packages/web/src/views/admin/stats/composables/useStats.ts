import { shallowRef } from 'vue'
import { getStats } from '@/api/admin/stats'
import { useAction } from '@/modules/admin/useAction'
import { summarize } from '../stats'
export function useStats() {
  const { run, busy, error } = useAction()
  const data = shallowRef<ReturnType<typeof summarize>>()
  function refresh() {
    data.value = undefined
    return run(async (signal) => {
      const stats = await getStats(signal)
      if (!signal.aborted) data.value = summarize(stats)
    })
  }
  refresh()
  return { data, busy, error, refresh }
}

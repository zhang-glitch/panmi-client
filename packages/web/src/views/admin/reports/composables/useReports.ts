import { ref, shallowRef, watch } from 'vue'
import { reports, type Report } from '@/api/admin/reports'
import { useRecords } from '@/modules/records/useRecords'
export function useReports() {
  const selected = shallowRef<Report>()
  const status = ref<Report['status'] | ''>('')
  const notice = ref('')
  const list = useRecords((cursor, signal) => reports(status.value, cursor, signal))
  function reload(message: string) {
    selected.value = undefined
    notice.value = message
    list.refilter()
  }
  watch(status, () => reload(''))
  return { list, status, selected, notice, reload }
}

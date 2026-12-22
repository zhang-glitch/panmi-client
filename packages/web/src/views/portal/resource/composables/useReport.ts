import { requestId } from '@/utils/requestId'
import { ref, watch } from 'vue'
import { errorMessage } from '@/api/http'
import { reportResource } from '@/api/resource'
import { ApiError, type ReportReason, type ResourceSummary } from '@panmi/shared'

export function useReport(
  props: { resourceId: string; status: ResourceSummary['reportStatus'] },
  onSuccess: () => void,
  refresh: () => void,
) {
  const busy = ref(false)
  const sent = ref(false)
  const error = ref('')
  const reason = ref<ReportReason>('invalid')
  const description = ref('')
  // 只在举报内容变更时换键，网络失败后可安全重试原表单。
  let key = requestId()
  watch([reason, description], () => {
    key = requestId()
    error.value = ''
  })
  async function submit() {
    if (busy.value || sent.value || props.status !== 'none') return
    if (reason.value === 'other' && !description.value) return
    busy.value = true
    error.value = ''
    try {
      await reportResource(props.resourceId, reason.value, description.value, key)
      sent.value = true
      onSuccess()
    } catch (e) {
      // 已在其他窗口举报时重新读取最新处理状态。
      if (e instanceof ApiError && e.code === 'REPORT_EXISTS') refresh()
      else error.value = errorMessage(e)
    } finally {
      busy.value = false
    }
  }

  return { busy, sent, error, reason, description, submit }
}

import { requestId } from '@/utils/requestId'
import { ref, onScopeDispose } from 'vue'
import { errorMessage } from '@/api/http'
import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'

// 同一表单失败重试沿用原键，切换目标或修改载荷时重新生成。
export function useAction() {
  const session = useSessionStore()
  const busy = ref(false),
    error = ref('')
  const controller = new AbortController()
  onScopeDispose(() => controller.abort())
  let previous = '',
    key = ''
  function idempotency(payload: object) {
    const next = JSON.stringify(payload)
    if (next !== previous) {
      previous = next
      key = requestId()
    }
    return key
  }
  async function run(task: (signal: AbortSignal) => Promise<void>) {
    if (busy.value) return
    busy.value = true
    error.value = ''
    try {
      await task(controller.signal)
      previous = ''
    } catch (e) {
      if (controller.signal.aborted) return
      if (e instanceof ApiError) {
        if (e.status === 401) session.requireLogin()
        if (e.code === 'IDEMPOTENCY_CONFLICT') previous = ''
      }
      error.value = errorMessage(e)
      if (e instanceof ApiError && e.fields) error.value += ' · ' + Object.values(e.fields).join('、')
    } finally {
      busy.value = false
    }
  }
  return { run, busy, error, idempotency }
}

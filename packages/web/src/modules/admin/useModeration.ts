import { ref } from 'vue'
import { ApiError } from '@panmi/shared'
import { useAction } from './useAction'

// 过期版本和已结案记录只能刷新后重新选择。网址占用同样返回 409，需留给表单修正。
export function useModeration() {
  const { busy, error, run, idempotency } = useAction()
  const stale = ref(false)
  async function execute(task: (signal: AbortSignal) => Promise<void>) {
    await run(async (signal) => {
      try {
        await task(signal)
      } catch (e) {
        if (e instanceof ApiError && ['VERSION_CONFLICT', 'STATE_CHANGED', 'NOT_FOUND'].includes(e.code))
          stale.value = true
        throw e
      }
    })
  }
  return { busy, error, stale, execute, idempotency }
}

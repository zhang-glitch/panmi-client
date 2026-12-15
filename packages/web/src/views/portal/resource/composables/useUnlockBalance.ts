import { ref, watch, computed } from 'vue'
import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { getBalance } from '@/api/points'
import { errorMessage } from '@/api/http'

export function useUnlockBalance(props: { signedIn: boolean; cost: number; insufficient?: boolean }) {
  const session = useSessionStore()
  const balance = ref<number>()
  const failure = ref('')
  const attempt = ref(0)
  const needsPoints = computed(
    () => props.insufficient || (balance.value !== undefined && balance.value < props.cost),
  )

  // 余额仅供确认前提示。实际扣减和报价校验由服务端完成。
  watch(
    [() => props.signedIn, attempt],
    async ([signedIn], _, cleanup) => {
      balance.value = undefined
      failure.value = ''
      if (!signedIn) return
      const controller = new AbortController()
      cleanup(() => controller.abort())
      try {
        const result = await getBalance(controller.signal)
        if (!controller.signal.aborted) balance.value = result.balance
      } catch (e) {
        if (controller.signal.aborted) return
        if (e instanceof ApiError && e.status === 401) session.requireLogin()
        else failure.value = errorMessage(e)
      }
    },
    { immediate: true },
  )

  return { balance, failure, attempt, needsPoints }
}

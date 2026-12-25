import { ref, watch, computed } from 'vue'
import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { getBalance } from '@/api/points'
import { withCancellation } from '@/api/cancellation'
import { errorMessage } from '@/api/http'

export function useUnlockBalance(props: {
  signedIn: boolean
  cost: number
  insufficient?: boolean
  summaryBalance?: number
}) {
  const session = useSessionStore()
  const fallback = ref<number>()
  const balance = computed(() => props.summaryBalance ?? fallback.value)
  const failure = ref('')
  const attempt = ref(0)
  const needsPoints = computed(
    () => props.insufficient || (balance.value !== undefined && balance.value < props.cost),
  )

  // 仅兼容尚未返回本人余额的旧版接口。0 是有效余额，不能重复查。
  watch(
    [() => props.signedIn && props.cost > 0 && props.summaryBalance === undefined, attempt],
    async ([needsBalance], _, cleanup) => {
      fallback.value = undefined
      failure.value = ''
      if (!needsBalance) return
      const controller = new AbortController()
      cleanup(() => controller.abort())
      try {
        const result = await withCancellation([controller.signal], 10000, getBalance)
        if (!controller.signal.aborted) fallback.value = result.balance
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

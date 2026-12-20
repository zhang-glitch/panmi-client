import { ref, watch, onScopeDispose } from 'vue'
import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { errorMessage } from '@/api/http'
import { getBalance, redeem, signIn, type Balance } from '@/api/points'

/** 按账号隔离余额与待重试的操作。兑换码仅保留在当前输入框中。 */
export function usePoints(userId: () => string | undefined) {
  const session = useSessionStore()
  const code = ref('')
  const points = ref<Balance>()
  const status = ref('')
  const busy = ref(false)
  const revision = ref(0)
  let signInKey: string | undefined
  let redeemKey: string | undefined
  let generation = 0
  onScopeDispose(() => {
    generation++
  })

  watch(
    code,
    () => {
      redeemKey = undefined
      status.value = ''
    },
    { flush: 'sync' },
  )
  watch(
    userId,
    () => {
      generation++
      signInKey = undefined
      code.value = ''
      points.value = undefined
      status.value = ''
      busy.value = false
      if (userId()) refresh()
    },
    { immediate: true, flush: 'sync' },
  )

  // 写操作成功后只重读余额。读取失败时不再重复上一次签到或兑换。
  async function run(action?: 'signin' | 'redeem') {
    if (!userId() || busy.value) return
    if (action === 'signin' && (!points.value || points.value.signedToday)) return
    if (action === 'redeem' && (!points.value || !code.value)) return
    const current = generation
    busy.value = true
    status.value = ''
    try {
      if (action === 'signin') {
        signInKey ??= crypto.randomUUID()
        await signIn(signInKey)
        if (current !== generation) return
        signInKey = undefined
        status.value = '今日已签到'
      } else if (action === 'redeem') {
        redeemKey ??= crypto.randomUUID()
        await redeem(code.value, redeemKey)
        if (current !== generation) return
        code.value = ''
        status.value = '兑换成功'
      }
      // 以写入成功为准通知流水和消息，即使后续余额查询失败也不重做交易。
      if (action) revision.value++
      const balance = await getBalance().catch((e) => {
        if (current === generation) points.value = undefined
        throw e
      })
      if (current === generation) points.value = balance
    } catch (e) {
      if (current !== generation) return
      if (e instanceof ApiError && e.status === 401) session.requireLogin()
      else status.value = errorMessage(e)
    } finally {
      if (current === generation) busy.value = false
    }
  }

  function refresh() {
    return run()
  }
  return {
    code,
    points,
    revision,
    status,
    busy,
    refresh,
    checkIn: () => run('signin'),
    exchange: () => run('redeem'),
  }
}

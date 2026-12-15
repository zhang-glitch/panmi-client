import { ref, watch } from 'vue'
import { errorMessage } from '@/api/http'
import { getBalance, redeem, signIn, type Balance } from '@/api/points'

/** 按账号隔离余额与待重试的操作。兑换码仅保留在当前输入框中。 */
export function usePoints(userId: () => string | undefined) {
  const code = ref('')
  const points = ref<Balance>()
  const status = ref('')
  const busy = ref(false)
  let signInKey: string | undefined
  let redeemKey: string | undefined
  let generation = 0

  watch(
    code,
    () => {
      redeemKey = undefined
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
      points.value = undefined
      const balance = await getBalance()
      if (current === generation) points.value = balance
    } catch (e) {
      if (current === generation) status.value = errorMessage(e)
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
    status,
    busy,
    refresh,
    checkIn: () => run('signin'),
    exchange: () => run('redeem'),
  }
}

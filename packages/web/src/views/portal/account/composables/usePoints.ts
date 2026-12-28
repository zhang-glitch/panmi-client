import { requestId } from '@/utils/requestId'
import { ref, watch, onScopeDispose } from 'vue'
import { ApiError, nextSigninReset } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { errorMessage } from '@/api/http'
import { getBalance, redeem, signIn, type Balance } from '@/api/points'

/** 按账号隔离余额与待重试的操作。未决兑换只保留在当前页面内存中。 */
export function usePoints(userId: () => string | undefined) {
  const session = useSessionStore()
  const code = ref('')
  // 取消兑换后保留输入。不能用兑换码是否非空判断签到或余额错误的展示位置。
  const codeError = ref('')
  const points = ref<Balance>()
  const status = ref('')
  const receipt = ref('')
  const busy = ref(false)
  const revision = ref(0)
  let signInKey: { day: number; key: string } | undefined
  let resetAt = nextSigninReset()
  const cacheKey = () => userId() + ':' + resetAt
  let pendingRedeem: { code: string; key: string } | undefined
  let generation = 0
  onScopeDispose(() => {
    generation++
  })

  watch(
    code,
    () => {
      codeError.value = ''
    },
    { flush: 'sync' },
  )
  watch(
    userId,
    () => {
      generation++
      signInKey = pendingRedeem = undefined
      receipt.value = ''
      code.value = ''
      points.value = undefined
      status.value = ''
      busy.value = false
      if (userId()) {
        resetAt = nextSigninReset()
        points.value = session.accountCache.balance.read(cacheKey())
        if (!points.value) refresh()
      }
    },
    { immediate: true, flush: 'sync' },
  )

  // 零点只刷新余额，不重放签到或清空兑换输入。跨日未决请求结束后立即复核。
  watch(
    [points, busy],
    ([wallet, pending], _, cleanup) => {
      if (!wallet?.signedToday || pending) return
      const timer = setTimeout(refresh, Math.max(0, resetAt - Date.now()))
      cleanup(() => clearTimeout(timer))
    },
    { immediate: true },
  )

  // 写操作成功后只重读余额。读取失败时不再重复上一次签到或兑换。
  async function run(action?: 'signin' | 'redeem') {
    if (!userId() || busy.value) return
    if (action === 'signin' && (!points.value || points.value.signedToday)) return
    const submitted = code.value.trim()
    if (action === 'redeem' && (!points.value || !submitted)) return
    const current = generation
    busy.value = true
    codeError.value = ''
    status.value = ''
    try {
      if (action === 'signin') {
        const day = nextSigninReset()
        if (signInKey?.day !== day) signInKey = { day, key: requestId() }
        await session.accountCache.change(['balance', 'transactions'], signIn(signInKey.key))
        if (current !== generation) return
        signInKey = undefined
        status.value = '今日已签到'
      } else if (action === 'redeem') {
        // 和服务端的兑换码标准化保持一致。断网后重新粘贴同一码仍属于同一次领取。
        const normalized = submitted.toUpperCase()
        if (pendingRedeem?.code !== normalized) pendingRedeem = { code: normalized, key: requestId() }
        const result = await session.accountCache.change(
          ['balance', 'transactions'],
          redeem(submitted, pendingRedeem.key),
        )
        if (current !== generation) return
        pendingRedeem = undefined
        code.value = ''
        status.value = result.delta ? `兑换成功，+${result.delta} 积分` : '兑换成功'
      }
      // 以写入成功为准通知流水和消息，即使后续余额查询失败也不重做交易。
      if (action) {
        receipt.value = status.value
        revision.value++
      }
      resetAt = nextSigninReset()
      const save = session.accountCache.balance.writer(cacheKey())
      const balance = await getBalance().catch((e) => {
        if (current === generation) points.value = undefined
        throw e
      })
      if (current === generation) {
        receipt.value = ''
        points.value = balance
        save(balance)
      }
    } catch (e) {
      if (current !== generation) return
      if (e instanceof ApiError && e.code === 'IDEMPOTENCY_CONFLICT') {
        if (action === 'signin') signInKey = undefined
        if (action === 'redeem') pendingRedeem = undefined
      }
      if (e instanceof ApiError && e.status === 401) session.requireLogin()
      else if (receipt.value) status.value = '余额刷新失败，请刷新积分，无需再次提交。'
      else if (action === 'redeem') codeError.value = errorMessage(e)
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
    codeError,
    points,
    revision,
    receipt,
    status,
    busy,
    refresh,
    checkIn: () => run('signin'),
    exchange: () => run('redeem'),
  }
}

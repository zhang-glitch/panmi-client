import { createAccountCache } from './accountCache'
import { ApiError } from '@panmi/shared'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { getCurrentUser, logout, type User } from '@/api/auth'
import { withCancellation } from '@/api/cancellation'

export const useSessionStore = defineStore('session', () => {
  const user = ref<User>()
  const isAdmin = computed(() => user.value?.role === 'admin' || user.value?.role === 'super_admin')
  const accountCache = createAccountCache()
  watch([() => user.value?.id, () => user.value?.role], accountCache.clear, { flush: 'sync' })
  const login = ref(false)
  const localLogin =
    import.meta.env.MODE === 'development' && import.meta.env.VITE_AUTH_MODE !== 'wechat'
  const lastAdmin = ref('/admin')
  // 工具库和个人中心收藏操作成功后，同步当前列表及正在加载的结果。
  const favoriteChange = ref<{ id: string; favorite: boolean }>()
  // 工具库由 KeepAlive 保留，个人中心写入公开版本时也要更新缓存列表。
  const catalogRevision = ref(0)
  // 个人中心写操作完成、同一账号前台复核成功后，通知常驻页头重新读取未读数。
  const inboxRevision = ref(0)
  // 详情解锁后同步已缓存的搜索列表，切换身份时清空。
  const unlocked = ref(new Set<string>())
  watch(
    () => user.value?.id,
    () => {
      inboxRevision.value = 0
      favoriteChange.value = undefined
      unlocked.value.clear()
      lastAdmin.value = '/admin'
    },
    { flush: 'sync' },
  )
  // 弹窗确认可能与启动时的身份探测交错，只接受最后一次操作的结果。
  const identifying = ref(false)
  // 首屏限流时公开概览可能先返回。即使前端一直没有用户，401 也必须能撤掉旧的个人状态。
  const guestRevision = ref(0)
  const retryIn = ref(0)
  const pauseReason = ref<'limited' | 'unavailable' | 'cancelled'>()
  const retryPaused = computed(() => !!pauseReason.value)
  let active: AbortController | undefined
  // 仅在首屏探测临时失败、资源摘要随后识别出账号时，允许补查一次。
  let retryStartup = false
  function waitForRetry(seconds: number, signal: AbortSignal) {
    retryIn.value = seconds
    const until = Date.now() + seconds * 1000
    return new Promise<void>((resolve) => {
      const timer = setInterval(() => {
        retryIn.value = Math.max(0, Math.ceil((until - Date.now()) / 1000))
        if (!retryIn.value) finish()
      }, 1000)
      function finish() {
        clearInterval(timer)
        signal.removeEventListener('abort', finish)
        retryIn.value = 0
        resolve()
      }
      signal.addEventListener('abort', finish, { once: true })
    })
  }
  // 只重试读取身份。不要重放扫码、兑换密钥或其他写请求。
  async function identify(
    parent?: AbortSignal,
    mode: 'login' | 'verify' | 'startup' | 'recovery' = 'login',
  ) {
    if (mode === 'recovery' && !retryStartup) return
    retryStartup = false
    active?.abort()
    const current = new AbortController()
    active = current
    identifying.value = true
    pauseReason.value = undefined
    // 扫码或密钥可能已生效。关闭弹窗时保留手动确认入口，旧请求不能干扰新的身份确认。
    function pause() {
      if (active === current) pauseReason.value = 'cancelled'
    }
    parent?.addEventListener('abort', pause, { once: true })
    try {
      const parents = parent ? [current.signal, parent] : [current.signal]
      return await withCancellation(parents, 0, async (signal) => {
        let retried = mode === 'recovery'
        while (!signal.aborted) {
          try {
            const previous = user.value
            const light = mode === 'verify' && !!previous
            const result = await withCancellation([signal], 10000, (requestSignal) =>
              getCurrentUser(requestSignal, light),
            )
            if (signal.aborted) return
            if (light) {
              result.avatar = previous.id === result.id ? previous.avatar : null
              if (previous.id === result.id && previous.role === result.role) inboxRevision.value++
            }
            user.value = result
            return
          } catch (error) {
            if (signal.aborted) return
            const status = error instanceof ApiError ? error.status : 0
            const unavailable = !status || status === 408 || status >= 500
            retryStartup = mode === 'startup' && unavailable && !retried
            // 仅在前台复核期间暂存原会话。连接中断、超时或服务不可用时继续遮挡页面。
            if (mode === 'verify' && user.value && unavailable) {
              pauseReason.value = 'unavailable'
              return
            }
            if (!(error instanceof ApiError) || status !== 429) {
              if (status === 401 && !user.value) guestRevision.value++
              user.value = undefined
              return
            }
            // 每次确认只自动重试一次。持续限流时交还操作权，不循环占用登录弹窗。
            if (retried) {
              pauseReason.value = 'limited'
              return
            }
            retried = true
            await waitForRetry(Math.min(60, Math.max(1, Math.ceil(error.retryAfter || 60))), signal)
          }
        }
      })
    } finally {
      parent?.removeEventListener('abort', pause)
      if (active === current) {
        if (parent?.aborted && parent.reason?.name === 'TimeoutError') user.value = undefined
        identifying.value = false
        active = undefined
      }
    }
  }
  function cancelIdentity() {
    retryStartup = false
    active?.abort()
    pauseReason.value = undefined
    active = undefined
    identifying.value = false
  }
  async function signOut() {
    try {
      await logout()
    } catch (e) {
      // 注销时会话可能已经自然过期，其他故障保留重试入口。
      if (!(e instanceof ApiError && e.status === 401)) throw e
    }
    expire(false)
  }
  function expire(prompt: boolean) {
    cancelIdentity()
    user.value = undefined
    login.value = prompt
  }
  function requireLogin() {
    expire(true)
  }
  return {
    accountCache,
    favoriteChange,
    catalogRevision,
    lastAdmin,
    isAdmin,
    localLogin,
    user,
    login,
    inboxRevision,
    unlocked,
    identifying,
    guestRevision,
    retryIn,
    pauseReason,
    retryPaused,
    cancelIdentity,
    identify,
    expire,
    signOut,
    requireLogin,
  }
})

import { createAccountCache } from './accountCache'
import { ApiError } from '@panmi/shared'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { getCurrentUser, logout, type User } from '@/api/auth'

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
  // 个人中心写操作完成时通知常驻页头重新读取未读数。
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
  let revision = 0
  async function identify(signal?: AbortSignal) {
    const current = ++revision
    identifying.value = true
    try {
      const result = await getCurrentUser(signal)
      if (current === revision && !signal?.aborted) user.value = result
    } catch {
      if (current === revision && (!signal?.aborted || signal.reason?.name === 'TimeoutError'))
        user.value = undefined
    } finally {
      if (current === revision) identifying.value = false
    }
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
    revision++
    identifying.value = false
    user.value = undefined
    login.value = prompt
  }
  function requireLogin() {
    expire(true)
  }
  return {
    accountCache,
    favoriteChange,
    lastAdmin,
    isAdmin,
    localLogin,
    user,
    login,
    inboxRevision,
    unlocked,
    identifying,
    identify,
    expire,
    signOut,
    requireLogin,
  }
})

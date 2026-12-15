import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { getCurrentUser, logout, type User } from '@/api/auth'

export const useSessionStore = defineStore('session', () => {
  const user = ref<User>()
  const login = ref(false)
  const lastAdmin = ref('/admin')
  // 个人中心写操作完成时通知常驻页头重新读取未读数。
  const inboxRevision = ref(0)
  // 详情解锁后同步已缓存的搜索列表，切换身份时清空。
  const unlocked = ref(new Set<string>())
  watch(
    () => user.value?.id,
    () => {
      unlocked.value.clear()
      lastAdmin.value = '/admin'
    },
    { flush: 'sync' },
  )
  // 弹窗确认可能与启动时的身份探测交错，只接受最后一次操作的结果。
  let revision = 0
  async function identify(signal?: AbortSignal) {
    const current = ++revision
    try {
      const result = await getCurrentUser(signal)
      if (current === revision && !signal?.aborted) user.value = result
    } catch {
      if (current === revision && !signal?.aborted) user.value = undefined
    }
  }
  async function signOut() {
    await logout()
    revision++
    user.value = undefined
  }
  function requireLogin() {
    revision++
    user.value = undefined
    login.value = true
  }
  return { lastAdmin, user, login, inboxRevision, unlocked, identify, signOut, requireLogin }
})

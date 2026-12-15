import { ref, watch, onMounted, onUnmounted } from 'vue'
import { getUnreadCount } from '@/api/messages'
import { useSessionStore } from '@/stores/session'
export function useUnreadCount() {
  const session = useSessionStore()
  const unread = ref(0)
  // 从后台回到页面时同步其他设备产生的消息。晚到的旧计数不能覆盖已读结果。
  let revision = 0
  function onVisibilityChange() {
    if (!document.hidden) refresh()
  }
  onMounted(() => document.addEventListener('visibilitychange', onVisibilityChange))
  onUnmounted(() => document.removeEventListener('visibilitychange', onVisibilityChange))

  async function refresh() {
    const current = ++revision
    const id = session.user?.id
    if (!id) return
    try {
      const data = await getUnreadCount()
      if (id === session.user?.id && current === revision) unread.value = data.count
    } catch {
      // 未读数仅用于提示，请求失败时保留最后一次有效结果。
    }
  }

  watch(() => session.inboxRevision, refresh)
  watch(
    () => session.user?.id,
    () => {
      unread.value = 0
      refresh()
    },
    { immediate: true },
  )

  return { unread, refresh }
}

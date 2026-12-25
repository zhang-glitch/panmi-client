import { ref, watch } from 'vue'
import { getUnreadCount } from '@/api/messages'
import { useSessionStore } from '@/stores/session'
export function useUnreadCount() {
  const session = useSessionStore()
  const unread = ref(0)
  // 从后台回到页面时同步其他设备产生的消息。晚到的旧计数不能覆盖已读结果。
  let revision = 0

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

  // 复核成功后才读取，切换身份由新布局初始化，避免新旧页头各发一次。
  watch(
    [() => session.user?.id, () => session.inboxRevision],
    ([id], [previous]) => {
      if (id !== previous) unread.value = 0
      refresh()
    },
    { immediate: true },
  )

  return { unread, refresh }
}

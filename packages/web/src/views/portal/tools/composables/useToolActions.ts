import { onDeactivated, ref, watch } from 'vue'
import { ApiError } from '@panmi/shared'
import { useSessionStore } from '@/stores/session'
import { setFavorite } from '@/api/tools'
import { errorMessage } from '@/api/http'

export function useToolActions() {
  const session = useSessionStore()
  const submitting = ref(false)
  // 仅在请求期间覆盖爱心的显示值。失败时移除覆盖，沿用列表中最后确认的状态。
  const pending = ref(new Map<string, boolean>())
  const failure = ref('')
  let intent: 'submit' | { id: string } | undefined
  onDeactivated(() => {
    intent = undefined
    submitting.value = false
    failure.value = ''
  })
  // 登录成功后恢复本次动作。关闭扫码框即丢弃意图，换账号不继承草稿或在途结果。
  watch(
    () => session.user?.id,
    () => {
      submitting.value = false
      pending.value = new Map()
      failure.value = ''
    },
  )
  watch(
    () => session.login,
    (open) => {
      if (open) return
      if (session.user && intent) {
        if (intent === 'submit') submitting.value = true
        else void favorite(intent.id, true)
      }
      intent = undefined
    },
  )
  function submit() {
    if (session.user) submitting.value = true
    else {
      intent = 'submit'
      session.login = true
    }
  }
  async function favorite(id: string, value: boolean) {
    if (!session.user) {
      intent = { id }
      session.login = true
      return
    }
    const active = pending.value
    if (active.has(id)) return
    active.set(id, value)
    failure.value = ''
    try {
      await session.accountCache.change(['favorites'], setFavorite(id, value))
      // 和个人中心共用成功事件，让正在加载的工具列表也能合并写入结果。
      if (active !== pending.value) return
      session.favoriteChange = { id, favorite: value }
    } catch (e) {
      if (active !== pending.value) return
      if (e instanceof ApiError && e.status === 401) session.requireLogin()
      else failure.value = errorMessage(e)
    } finally {
      active.delete(id)
    }
  }
  return { submitting, submit, favorite, pending, failure }
}

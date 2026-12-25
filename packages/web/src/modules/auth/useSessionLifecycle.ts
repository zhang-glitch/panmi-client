import { onScopeDispose, ref, watch } from 'vue'
import { bindSession } from '@/api/http'
import { useSessionStore } from '@/stores/session'

export function useSessionLifecycle() {
  const session = useSessionStore()
  const generation = ref(0)
  let verification: ReturnType<typeof session.identify> | undefined
  let version = 0
  const root = document.documentElement
  watch(
    [() => session.user?.id, () => session.user?.role],
    ([id], [previous], cleanup) => {
      // 退出、换人或降权时销毁旧布局（含 KeepAlive、草稿及弹层）。
      // 游客登录保留当前路由和页面内意图，不读取外部 redirect，也不重放写操作。
      if (previous) generation.value++
      if (!id) {
        root.removeAttribute('data-checking-session')
        return
      }
      const controller = new AbortController()
      bindSession({ signal: controller.signal, expire: session.expire })
      cleanup(() => {
        controller.abort()
        bindSession()
      })
    },
    { flush: 'sync' },
  )

  async function verify() {
    const current = ++version
    // 在进入后台时就遮住私人内容，包括传送到 body 的弹窗。回到前台先核实 Cookie。
    if (session.user) {
      root.setAttribute('data-checking-session', '')
      if (document.hidden) return
      if (!verification || !session.retryIn) verification = session.identify(undefined, 'verify')
      await verification
      if (current !== version) return
      verification = undefined
      if (session.retryPaused) return
    }
    root.removeAttribute('data-checking-session')
  }
  document.addEventListener('visibilitychange', verify)
  onScopeDispose(() => {
    version++
    session.cancelIdentity()
    document.removeEventListener('visibilitychange', verify)
    root.removeAttribute('data-checking-session')
  })
  session.identify(undefined, 'startup')
  return { generation, verify }
}
